// Separação de voz e banda (spec 007): recurso opcional que usa yt-dlp, ffmpeg e Python.
// Sem as ferramentas, `enabled` fica falso e o karaokê funciona como antes.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pickNext, pickNextKey, pruneList, parseProgress, publicStatuses, isVideoId, STEM_NAMES } from './stems-plan.js';
import { keyNames, parseKey } from './tone.js';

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
  /** @param {{root: string, home?: string, dir: string, onChange?: () => void, maxBytes?: number, log?: Console}} opts */
  constructor({ root, home = root, dir, onChange, maxBytes, log = console }) {
    this.root = root; // pasta do app (scripts/separar.py)
    this.dir = dir;
    this.modelsDir = path.join(home, '.separador', 'models');
    this.onChange = onChange || (() => {});
    this.maxBytes = maxBytes ?? (Number(process.env.KARAOKE_STEMS_MAX_GB) || 5) * GB;
    this.log = log;
    this.statuses = {};  // videoId -> { status, progress?, error? }
    this.wanted = [];
    this.running = null; // { id, child }
    this.keys = {};      // videoId -> tom original (spec 013); null = não deu para identificar
    Object.assign(this, detectTools(home));
    if (this.enabled) this._scanCache();
  }

  _scanCache() {
    let names = [];
    try { names = fs.readdirSync(this.dir); } catch { return; }
    for (const id of names) {
      if (isVideoId(id) && STEM_NAMES.every((s) => fs.existsSync(this.filePath(id, s)))) this._ready(id, this._readMeta(id).key);
    }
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
    return { enabled: this.enabled, reason: this.reason, items: publicStatuses(this.statuses, this.wanted) };
  }

  /** Lista de vídeos que vão tocar, em ordem. Dispara o processamento do próximo. */
  sync(wanted) {
    const changed = wanted.join() !== this.wanted.join();
    this.wanted = wanted;
    if (!this.enabled) return;
    const now = new Date();
    for (const id of wanted) if (this.isReady(id)) { try { fs.utimesSync(path.join(this.dir, id), now, now); } catch { /* ignora */ } }
    if (changed) this._pump();
  }

  /** Vídeo adicionado de novo: se falhou antes, tenta outra vez. */
  retry(id) {
    if (this.statuses[id]?.status === 'error') { delete this.statuses[id]; this._pump(); }
  }

  stop() { this.running?.child?.kill(); }

  _set(id, status) { this.statuses[id] = status; this.onChange(); }

  _pump() {
    if (!this.enabled || this.running) return;
    // Separar vem primeiro: o tom original é só uma informação a mais.
    const id = pickNext(this.wanted, this.statuses);
    const keyId = id ? null : pickNextKey(this.wanted, this.statuses, this.keys);
    if (!id && !keyId) return;
    this.running = { id: id || keyId, child: null };
    (id ? this._process(id) : this._findKey(keyId)).finally(() => {
      this.running = null;
      this._prune();
      this._pump();
    });
  }

  async _process(id) {
    const out = path.join(this.dir, id);
    const started = Date.now();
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

      this._set(id, { status: 'separating', progress: 0 });
      await this._run(this.tools.python, ['-I', path.join(this.root, 'scripts', 'separar.py'), wav, out, this.modelsDir],
        (p) => this._set(id, { status: 'separating', progress: p }));
      fs.rmSync(wav, { force: true });
      for (const s of STEM_NAMES) if (!fs.existsSync(this.filePath(id, s))) throw new Error(`faltou a faixa ${s}`);
      fs.writeFileSync(this._metaPath(id), JSON.stringify({ videoId: id, createdAt: Date.now(), seconds: (Date.now() - started) / 1000 }));
      this.log.log(`Voz e banda separadas: ${id} (${Math.round((Date.now() - started) / 1000)} s)`);
      this._set(id, { status: 'ready' });
    } catch (err) {
      this.log.warn(`Separação falhou para ${id}: ${err.message}`);
      fs.rmSync(out, { recursive: true, force: true });
      this._set(id, { status: 'error', error: err.message.slice(0, 200) });
    }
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

  /** Roda uma ferramenta e devolve a última linha que ela escreveu na saída padrão. */
  _run(cmd, args, onProgress = () => {}) {
    return new Promise((resolve, reject) => {
      const env = {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUNBUFFERED: '1',
        PATH: [path.dirname(this.tools.ffmpeg), process.env.PATH].join(path.delimiter),
      };
      const child = spawn(cmd, args, { env, windowsHide: true });
      if (this.running) this.running.child = child;
      const tail = [];
      let lastP = -1;
      let lastOut = '';
      const onData = (buf, isOut) => {
        for (const line of buf.toString('utf8').split(/[\r\n]+/)) {
          if (!line.trim()) continue;
          if (isOut) lastOut = line.trim();
          tail.push(line); if (tail.length > 8) tail.shift();
          const p = parseProgress(line);
          if (p != null && p !== lastP && (p - lastP >= 5 || p === 100)) { lastP = p; onProgress(p); }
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

  _prune() {
    let names = [];
    try { names = fs.readdirSync(this.dir); } catch { return; }
    const entries = [];
    for (const id of names) {
      const p = path.join(this.dir, id);
      try { entries.push({ id, bytes: dirSize(p), usedAt: fs.statSync(p).mtimeMs }); } catch { /* sumiu */ }
    }
    const keep = [...this.wanted, this.running?.id].filter(Boolean);
    for (const id of pruneList(entries, this.maxBytes, keep)) {
      fs.rmSync(path.join(this.dir, id), { recursive: true, force: true });
      delete this.statuses[id];
      delete this.keys[id];
    }
  }
}
