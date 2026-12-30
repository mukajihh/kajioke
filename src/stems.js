// Separação de voz e banda (spec 007): recurso opcional que usa yt-dlp, ffmpeg e Python.
// Sem as ferramentas, `enabled` fica falso e o karaokê funciona como antes.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pickNext, pickNextKey, pruneList, parseProgress, separationProgress, publicStatuses, isVideoId, STEM_NAMES, pickNextWords, wordsKey } from './stems-plan.js';
import { alignId, alignInput } from './word-timing.js';
import { keyNames, parseKey } from './tone.js';
import { CHOIR_MODEL, averageSeconds, bandModels, fitsModel, parseDevice, parseDone, planModels } from './stem-models.js';

const IS_WIN = process.platform === 'win32';
const GB = 1024 ** 3;

/** Procura um executável no PATH (no Windows, também com .exe). */
export function which(name) {
  const exts = IS_WIN ? ['.exe', '.cmd', ''] : [''];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const p = path.join(dir.replace(/^"|"$/g, ''), name + ext);
      try { if (fs.statSync(p).isFile()) return p; } catch { /* não está aqui */ }
    }
  }
  return null;
}

/** Descobre as ferramentas: variáveis de ambiente > .separador/config.json > padrões. */
/** @param {string} root pasta base do .separador (KARAOKE_HOME ou a do projeto) */
export function detectTools(root) {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(path.join(root, '.separador', 'config.json'), 'utf8')); } catch { /* sem config */ }
  const venvPy = path.join(root, '.separador', 'venv', IS_WIN ? 'Scripts/python.exe' : 'bin/python');
  const tools = {
    ytdlp: process.env.KARAOKE_YTDLP || cfg.ytdlp || which('yt-dlp'),
    ffmpeg: process.env.KARAOKE_FFMPEG || cfg.ffmpeg || which('ffmpeg'),
    python: process.env.KARAOKE_PYTHON || cfg.python || venvPy,
  };
  const missing = Object.entries(tools).filter(([, p]) => !p || !fs.existsSync(p)).map(([k]) => k);
  const names = { ytdlp: 'yt-dlp', ffmpeg: 'ffmpeg', python: 'ambiente Python (.separador)' };
  return {
    tools,
    enabled: missing.length === 0,
    reason: missing.length
      ? `Falta instalar: ${missing.map((k) => names[k]).join(', ')}. ${process.env.KARAOKE_PACKAGED === '1' ? 'Abra o atalho "Instalar separação de voz".' : 'Rode "npm run instalar-separacao".'}`
      : undefined,
  };
}

function dirSize(dir) {
  let total = 0;
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    total += f.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

export class StemsService {
  /** @param {{root: string, home?: string, dir: string, onChange?: () => void, onWords?: (videoId: string, lyricsId: number, found: object) => void, model?: string|null, maxGb?: number, log?: Console}} opts */
  constructor({ root, home = root, dir, onChange, onWords, model = null, maxGb = 5, log = console }) {
    this.root = root; // pasta do app (scripts/separar.py)
    this.dir = dir;
    this.modelsDir = path.join(home, '.separador', 'models');
    this.onChange = onChange || (() => {});
    this.onWords = onWords || (() => {});
    this.maxBytes = maxGb * GB;
    this.log = log;
    this.statuses = {};  // videoId -> { status, progress?, error? }
    this.wanted = [];
    this.songs = [];     // { videoId, lyrics }: letras sem o tempo das palavras (spec 015)
    this.wordsTried = new Set();
    this.wordsModel = null; // null: não conferido; 'loading'; 'ready'; 'error'
    this.running = null; // { id, child }
    this.keys = {};      // videoId -> tom original (spec 013); null = não deu para identificar
    this.runs = [];      // preparos já medidos aqui: { model, seconds, at } (spec 023)
    this.device = null;  // 'cuda', 'mps' ou 'cpu'; null = perguntando ao PyTorch
    this.model = model;  // escolhido no admin: 'fast', 'detailed', 'choir' ou null, o padrão do computador
    this.choirOk = false; // a biblioteca instalada serve para o modelo com coro
    this.madeWith = {};  // videoId -> modelo com que foi preparado
    this.downloads = {}; // modelo que baixa enquanto outro atende: arquivo -> { status: 'loading'|'error', progress }
    Object.assign(this, detectTools(home));
    if (this.enabled) { this._scanCache(); this._findDevice(); }
  }

  _scanCache() {
    let names = [];
    try { names = fs.readdirSync(this.dir); } catch { return; }
    this.runs = [];
    for (const id of names) {
      if (!isVideoId(id) || !this._hasTracks(id)) continue;
      const meta = this._readMeta(id);
      if (meta.model && meta.prepSeconds > 0) this.runs.push({ model: meta.model, seconds: meta.prepSeconds, at: meta.createdAt || 0 });
      if (this.statuses[id]) continue;
      this.madeWith[id] = meta.model;
      this._ready(id, meta.key);
    }
  }

  _hasTracks(id) { return STEM_NAMES.every((s) => fs.existsSync(this.filePath(id, s))); }

  /** Modelo escolhido, se este computador puder usá-lo. */
  get chosen() { return this.model === CHOIR_MODEL.id && this.device && !this.choirOk ? null : this.model; }

  /** Pergunta uma vez, ao abrir, qual placa o PyTorch usa e se a biblioteca serve para o modelo com coro. */
  async _findDevice() {
    let found = null;
    try {
      found = parseDevice(await this._run(this.tools.python, ['-I', this._separator(), '--dispositivo'], undefined, (c) => { this.deviceChild = c; }));
    } catch (err) { this.log.warn(`Não deu para conferir a placa de vídeo: ${err.message}`); }
    this.deviceChild = null;
    if (this.stopped) return;
    this.device = found?.device || 'cpu';
    this.choirOk = Boolean(found?.choir);
    if (this.model !== this.chosen) {
      this.log.warn('A separação instalada não serve para o modelo com coro. Usando o padrão deste computador.');
      this._scanCache();
    }
    this.onChange();
    this._pump();
  }

  _separator() { return path.join(this.root, 'scripts', 'separar.py'); }

  _models() {
    return planModels({ device: this.device, chosen: this.chosen, has: (f) => this._hasModel(f) });
  }

  _hasModel(file) { return this.downloads[file]?.status !== 'loading' && fs.existsSync(path.join(this.modelsDir, file)); }

  /** Troca o modelo da festa (spec 024). A música que está sendo preparada termina com o antigo, e as prontas da fila ficam. */
  setModel(model) {
    this.model = model;
    if (!this.enabled || !this.device) return;
    this.downloads = Object.fromEntries(Object.entries(this.downloads).filter(([, d]) => d.status === 'loading')); // o que falhou tenta de novo
    const first = planModels({ device: this.device, chosen: this.chosen, has: () => true }).use[0];
    if (!this._hasModel(first.file)) this._download(first);
    this.onChange();
    this._pump();
  }

  setMaxGb(gb) { this.maxBytes = gb * GB; this._prune(); }

  /** Apaga as músicas preparadas, menos as da fila e a que está tocando (spec 024). */
  clear() {
    this._prune(0);
    this._scanCache();
    this.onChange();
  }

  usedBytes() { try { return dirSize(this.dir); } catch { return 0; } }

  /** O que a tela de admin mostra sobre a separação (spec 024). */
  adminState() {
    if (!this.enabled || !this.device) return { enabled: this.enabled, reason: this.reason, device: null, models: [] };
    const list = bandModels(this.device);
    const chosen = planModels({ device: this.device, chosen: this.chosen, has: () => true }).use[0];
    const models = [list.find((m) => m.id === 'fast'), list.find((m) => m.id === 'detailed'), ...(this.choirOk ? [CHOIR_MODEL] : [])];
    return {
      enabled: true, device: this.device, default: list[0].id, chosen: chosen.id,
      // Enquanto o escolhido baixa, outro atende.
      using: this._models().use[0].id,
      models: models.map((m) => ({ id: m.id, mb: m.mb, seconds: averageSeconds(this.runs, m.id), here: this._hasModel(m.file), ...(this.downloads[m.file] && { download: { status: this.downloads[m.file].status, progress: this.downloads[m.file].progress } }) })),
    };
  }

  /** Baixa um modelo sem segurar a separação, que continua com o anterior. */
  _download(model) {
    if (this.downloads[model.file]) return;
    const d = this.downloads[model.file] = { status: 'loading', progress: 0 };
    this.log.log(`Baixando o modelo ${model.name} (${model.mb} MB, só na primeira vez)`);
    this._run(this.tools.python, ['-I', this._separator(), '--baixar', this.modelsDir, model.file],
      (p) => { d.progress = p; this.onChange(); }, (c) => { d.child = c; })
      .then(() => { delete this.downloads[model.file]; this.log.log(`Modelo ${model.name} pronto`); })
      .catch((err) => { d.status = 'error'; if (!this.stopped) this.log.warn(`Não deu para baixar o modelo ${model.name}: ${err.message}`); })
      .finally(() => { delete d.child; this.onChange(); this._pump(); });
  }

  filePath(id, stem) { return path.join(this.dir, id, `${stem}.ogg`); }

  _metaPath(id) { return path.join(this.dir, id, 'meta.json'); }

  _readMeta(id) {
    try { return JSON.parse(fs.readFileSync(this._metaPath(id), 'utf8')) || {}; } catch { return {}; }
  }

  /** Marca como pronta, com os nomes do tom (keyNames) quando ele é conhecido. */
  _ready(id, key) {
    if (key !== undefined) this.keys[id] = key;
    const keys = keyNames(this.keys[id]);
    this.statuses[id] = { status: 'ready', ...(keys && { keys }) };
  }

  isReady(id) { return this.statuses[id]?.status === 'ready'; }

  publicState() {
    // Tempo de preparo neste computador, com o modelo que seria usado agora (spec 023).
    const seconds = this.device ? averageSeconds(this.runs, this._models().use[0].id) : null;
    return { enabled: this.enabled, reason: this.reason, seconds, items: publicStatuses(this.statuses, this.wanted) };
  }

  /**
   * Lista de vídeos que vão tocar, em ordem. Dispara o processamento do próximo.
   * @param {{videoId: string, lyrics: object}[]} [songs] músicas que precisam do tempo das palavras (spec 015)
   */
  sync(wanted, songs = []) {
    for (const id of wanted) {
      // Pedida agora, mas preparada antes de o coro ser escolhido (ou deixar de ser): prepara de novo.
      if (this.enabled && !this.wanted.includes(id) && this.isReady(id) && !fitsModel(this.madeWith[id], this.chosen)) delete this.statuses[id];
    }
    const changed = wanted.join() !== this.wanted.join() || songs.map(wordsKey).join() !== this.songs.map(wordsKey).join();
    this.wanted = wanted;
    this.songs = songs;
    // Saiu da lista: se voltar, olha de novo (o resultado pode estar guardado).
    const keys = new Set(songs.map(wordsKey));
    for (const k of this.wordsTried) if (!keys.has(k)) this.wordsTried.delete(k);
    if (!this.enabled) return;
    const now = new Date();
    for (const id of wanted) if (this.isReady(id)) { try { fs.utimesSync(path.join(this.dir, id), now, now); } catch { /* ignora */ } }
    if (changed) this._pump();
  }

  /** Vídeo adicionado de novo: se falhou antes, tenta outra vez. */
  retry(id) {
    if (this.statuses[id]?.status === 'error') { delete this.statuses[id]; this._pump(); }
  }

  stop() { this.stopped = true; for (const c of [this.running?.child, this.modelChild, this.deviceChild, ...Object.values(this.downloads).map((d) => d.child)]) c?.kill(); }

  _set(id, status) { this.statuses[id] = status; this.onChange(); }

  _pump() {
    if (!this.enabled || this.stopped || this.running) return;
    // Separar vem primeiro: o tom original é só uma informação a mais.
    // Sem saber a placa, não dá para escolher o modelo: espera a resposta.
    // Se o único modelo que serve ainda está downloading, espera também: baixar duas vezes estragaria o arquivo.
    const downloading = this.device && this.downloads[this._models().use[0].file]?.status === 'loading';
    const id = this.device && !downloading && pickNext(this.wanted, this.statuses);
    const song = id ? null : pickNextWords(this.songs, this.statuses, this.wordsTried);
    // Enquanto o modelo das palavras baixa, o resto continua.
    const words = song && this._wordsModelReady() ? song : null;
    const keyId = id || words ? null : pickNextKey(this.wanted, this.statuses, this.keys);
    if (!id && !words && !keyId) return;
    this.running = { id: id || words?.videoId || keyId, child: null };
    (id ? this._process(id) : words ? this._findWords(words) : this._findKey(keyId)).finally(() => {
      this.running = null;
      this._prune();
      this._pump();
    });
  }

  async _process(id) {
    const out = path.join(this.dir, id);
    const started = Date.now();
    const chosen = this.chosen; // se o modelo falhar e outro atender, não tenta de novo nesta festa
    const before = this._hasTracks(id) ? this._readMeta(id) : null; // preparada antes, com outro modelo
    try {
      fs.mkdirSync(out, { recursive: true });
      this._set(id, { status: 'downloading', progress: 0 });
      await this._run(this.tools.ytdlp, [
        '--js-runtimes', `node:${process.execPath}`,
        '-f', 'bestaudio/best', '-x', '--audio-format', 'wav',
        '--ffmpeg-location', this.tools.ffmpeg,
        '--no-playlist', '--newline', '--no-mtime',
        '-o', path.join(out, 'source.%(ext)s'),
        '--', `https://www.youtube.com/watch?v=${id}`,
      ], (p) => this._set(id, { status: 'downloading', progress: p }));
      const wav = path.join(out, 'source.wav');
      if (!fs.existsSync(wav)) throw new Error('o download não gerou o áudio');

      const { model, seconds } = await this._separate(id, wav, out);
      fs.rmSync(wav, { force: true });
      for (const s of STEM_NAMES) if (!fs.existsSync(this.filePath(id, s))) throw new Error(`faltou a faixa ${s}`);
      fs.writeFileSync(this._metaPath(id), JSON.stringify({ videoId: id, model: model.id, createdAt: Date.now(), seconds: (Date.now() - started) / 1000, prepSeconds: seconds }));
      if (seconds > 0) this.runs.push({ model: model.id, seconds, at: Date.now() });
      this.log.log(`Voz e banda separadas: ${id}, modelo ${model.name} (${Math.round((Date.now() - started) / 1000)} s)`);
      this.madeWith[id] = chosen;
      this._set(id, { status: 'ready' });
    } catch (err) {
      this.log.warn(`Separação falhou para ${id}: ${err.message}`);
      if (before && this._hasTracks(id)) { // sem internet, por exemplo: melhor a banda de antes do que a original
        fs.rmSync(path.join(out, 'source.wav'), { force: true });
        this.madeWith[id] = chosen;
        this._ready(id, before.key);
        return this.onChange();
      }
      fs.rmSync(out, { recursive: true, force: true });
      this._set(id, { status: 'error', error: err.message.slice(0, 200) });
    }
  }

  /** Separa com o modelo escolhido e, se ele falhar, com o próximo do plano (spec 023). */
  async _separate(id, wav, out) {
    const { use, download } = this._models();
    if (download) this._download(download);
    let failure;
    for (const model of use) {
      if (this.stopped) break;
      if (failure) this.log.warn(`O modelo anterior falhou para ${id} (${failure.message}). Tentando o ${model.name}.`);
      this._set(id, { status: 'separating', progress: 0 });
      try {
        const line = await this._run(this.tools.python, ['-I', this._separator(), wav, out, this.modelsDir, model.file, ...(model === CHOIR_MODEL ? ['1'] : [])],
          (p) => this._set(id, { status: 'separating', progress: p }), undefined, separationProgress());
        return { model, seconds: parseDone(line)?.seconds || 0 };
      } catch (err) { failure = err; }
    }
    throw failure || new Error('interrompido');
  }

  /** Identifica o tom original (spec 013). Se falhar, a música continua pronta, só sem essa informação. */
  async _findKey(id) {
    let key = null;
    try {
      const scripts = path.join(this.root, 'scripts');
      const line = await this._run(this.tools.python, ['-I', path.join(scripts, 'tom.py'), path.join(this.dir, id), path.join(scripts, 'modelos', 'tom.onnx')]);
      key = parseKey(line);
      if (!key) throw new Error(`resposta inesperada: ${line}`);
      fs.writeFileSync(this._metaPath(id), JSON.stringify({ ...this._readMeta(id), key }));
      this.log.log(`Tom original de ${id}: ${keyNames(key)?.[0] || 'sem certeza'} (confiança ${Math.round(key.confidence * 100)}%)`);
    } catch (err) {
      this.log.warn(`Não deu para identificar o tom de ${id}: ${err.message}`);
    }
    this._ready(id, key);
    this.onChange();
  }

  /** O modelo que acha as palavras (1,2 GB) já está aqui? Se não, baixa uma vez, sem segurar a separação. */
  _wordsModelReady() {
    if (this.wordsModel === null) {
      if (fs.existsSync(path.join(this.modelsDir, 'mms_fa', 'model.pt'))) this.wordsModel = 'ready';
      else {
        this.wordsModel = 'loading';
        this.log.log('Baixando o modelo que acompanha a letra pela voz (1,2 GB, só na primeira vez)');
        this._run(this.tools.python, ['-I', this._wordsScript(), '--baixar', this.modelsDir], undefined, (c) => { this.modelChild = c; })
          .then(() => { this.wordsModel = 'ready'; this.log.log('Modelo da letra pronto'); })
          .catch((err) => { this.wordsModel = 'error'; this.log.warn(`Não deu para baixar o modelo da letra: ${err.message}`); })
          .finally(() => { this.modelChild = null; this._pump(); });
      }
    }
    return this.wordsModel === 'ready';
  }

  _wordsScript() { return path.join(this.root, 'scripts', 'palavras.py'); }

  /** Acha na voz o tempo de cada palavra (spec 015). Se falhar, a letra continua por linha. */
  async _findWords({ videoId: id, lyrics }) {
    this.wordsTried.add(wordsKey({ videoId: id, lyrics }));
    const dir = path.join(this.dir, id);
    const read = () => {
      try {
        const r = JSON.parse(fs.readFileSync(path.join(dir, 'palavras.json'), 'utf8'));
        return r.lyricsId === alignId(lyrics) ? r : null;
      } catch { return null; }
    };
    try {
      let found = read();
      if (!found) {
        const input = path.join(dir, 'letra.json');
        fs.writeFileSync(input, JSON.stringify(alignInput(lyrics)));
        try { await this._run(this.tools.python, ['-I', this._wordsScript(), dir, this.modelsDir]); } finally { fs.rmSync(input, { force: true }); }
        found = read();
        if (!found) throw new Error('o resultado não foi gravado');
        this.log.log(`Tempo das palavras de ${id}: ${Math.round(found.agree * 100)}% das linhas concordam, atraso de ${found.shift} s`);
      }
      this.onWords(id, lyrics.id, found);
    } catch (err) {
      this.log.warn(`Não deu para achar o tempo das palavras de ${id}: ${err.message}`);
    }
  }

  /** Roda uma ferramenta e devolve a última linha que ela escreveu na saída padrão. */
  _run(cmd, args, onProgress = () => {}, onChild = (c) => { if (this.running) this.running.child = c; }, readProgress = parseProgress) {
    return new Promise((resolve, reject) => {
      const env = {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUNBUFFERED: '1',
        PATH: [path.dirname(this.tools.ffmpeg), process.env.PATH].join(path.delimiter),
      };
      const child = spawn(cmd, args, { env, windowsHide: true });
      onChild(child);
      const tail = [];
      let lastP = -1;
      let lastOut = '';
      const onData = (buf, isOut) => {
        for (const line of buf.toString('utf8').split(/[\r\n]+/)) {
          if (!line.trim()) continue;
          if (isOut) lastOut = line.trim();
          tail.push(line); if (tail.length > 8) tail.shift();
          const p = readProgress(line);
          if (p != null && p > lastP) { lastP = p; onProgress(p); }
        }
      };
      child.stdout.on('data', (buf) => onData(buf, true));
      child.stderr.on('data', (buf) => onData(buf, false));
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolve(lastOut);
        else reject(new Error(`${path.basename(cmd)} saiu com código ${code}: ${tail.filter((l) => /error|erro/i.test(l)).at(-1) || tail.at(-1) || ''}`));
      });
    });
  }

  _prune(maxBytes = this.maxBytes) {
    let names = [];
    try { names = fs.readdirSync(this.dir); } catch { return; }
    const entries = [];
    for (const id of names) {
      const p = path.join(this.dir, id);
      try { entries.push({ id, bytes: dirSize(p), usedAt: fs.statSync(p).mtimeMs }); } catch { /* sumiu */ }
    }
    const keep = [...this.wanted, this.running?.id].filter(Boolean);
    for (const id of pruneList(entries, maxBytes, keep)) {
      fs.rmSync(path.join(this.dir, id), { recursive: true, force: true });
      delete this.statuses[id];
      delete this.keys[id];
    }
  }
}
