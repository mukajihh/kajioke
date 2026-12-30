#!/usr/bin/env node
// Kajiokê: servidor local (HTTP + Socket.IO).
import express from 'express';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { findArtist } from './song-artist.js';
import { Store } from './state.js';
import { shortTitle } from './title.js';
import { searchVideos, resolveVideo, videoDetails } from './youtube.js';
import { findLyrics, searchLyrics, getLyricsById } from './lyrics.js';
import { urlFor, urlsFor, isLoopback, qrDataUrl, qrTerminal, localAddresses } from './network.js';
import { checkNetwork } from './netcheck.js';
import { AddressService } from './address.js';
import { findRunning, listenOnFirst, portsToTry } from './port.js';
import { StemsService } from './stems.js';
import { appHome } from './paths.js';
import { copyExtension, extensionDir, openCommands } from './extension.js';
import fs from 'node:fs';
import { romanize } from './romaji-service.js';
import { needsRomaji } from './romaji.js';
import { voiceJobs, withoutWords, sameLyrics } from './word-timing.js';
import { wantedStems, STEM_NAMES } from './stems-plan.js';
import { parseStemKey, soundOf, stemKey } from './stem-models.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTS = portsToTry(); // 80 e, se não der, 3000 (spec 010)
let PORT = PORTS[0];        // definida ao abrir o servidor
const HOME = appHome(ROOT); // dados: pasta do projeto em desenvolvimento, pasta do usuário no app instalado (spec 008)
const DATA_FILE = process.env.KARAOKE_DATA || path.join(HOME, 'data', 'state.json');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const app = express();
const http = createServer(app);
const io = new Server(http, { serveClient: true });

let networkWarnings = [];
const store = new Store({ file: DATA_FILE, onChange: () => broadcast() });
// Separação de voz e banda (spec 007): opcional, desligada se faltar alguma ferramenta.
const stems = new StemsService({ root: ROOT, home: HOME, dir: path.join(path.dirname(DATA_FILE), 'stems'), onChange: () => broadcast(),
  onWords: (videoId, lyricsId, found) => store.setVoiceTiming(videoId, lyricsId, found) });
// Endereço amigável, ex.: kajioke.local (spec 010). As TVs recarregam o endereço quando ele muda.
const address = new AddressService({ file: path.join(path.dirname(DATA_FILE), 'endereco.json'), onChange: () => io.emit('address:changed') });
const friendlyUrl = () => (address.host ? urlFor(address.host, PORT) : null);

/** Estado para as telas. O tempo por palavra (spec 015) é grande e só a TV usa, na música atual. */
function fullState({ words = false } = {}) {
  const { queue, player, history, away } = store.state;
  return {
    queue: queue.map(withoutWords), away, history: history.map(withoutWords),
    player: words ? player : { ...player, current: withoutWords(player.current) },
    stems: stems.publicState(),
  };
}

// ---------- TVs: a primeira conectada é a principal (controla o avanço) ----------
const tvs = []; // socket ids em ordem de chegada
const isPrimaryTv = (socket) => tvs[0] === socket.id;

function broadcast() {
  stems.sync(wantedStems(store.state), voiceJobs(store.state));
  io.to('phones').emit('state', fullState());
  const s = fullState({ words: true });
  for (const id of tvs) io.to(id).emit('state', { ...s, tvPrimary: tvs[0] === id });
}

function tvCommand(action, extra = {}) {
  // atenção: io.to([]) enviaria para todo mundo
  if (tvs.length) io.to(tvs).emit('player:command', { action, ...extra });
}

/** Andamento da música para a barra dos celulares (spec 011): leve, sem o estado inteiro. */
function sendPosition() {
  const { current, position, duration } = store.state.player;
  if (current) io.to('phones').emit('player:position', { itemId: current.id, position, duration });
}

function toast(message, kind = 'info') {
  io.emit('toast', { message, kind });
}

// ---------- Artista ----------
/** Confirma quem é o artista quando o título não deixa claro (spec 019). */
async function fetchArtistFor(item) {
  if (item && !item.artist) store.setArtist(item.id, await findArtist(item.video));
}

// ---------- Letras ----------
const lyricsInFlight = new Set();
async function fetchLyricsFor(item) {
  if (!item || lyricsInFlight.has(item.id)) return;
  lyricsInFlight.add(item.id);
  // Se alguém escolheu a letra enquanto isso, vale a escolha da pessoa.
  const save = (...args) => {
    const now = store.findItem(item.id);
    if (now && now.lyricsSource !== 'none' && !(now.lyricsSource === 'lyrics' && now.lyrics)) store.setLyrics(item.id, ...args);
  };
  try {
    const details = fetchCaptionsFor(item);
    if (!item.video.duration) await details; // vídeo que entrou por link
    if (!item.video.duration) return; // a busca acontece quando a TV informar a duração (tv:progress)
    save(await romanize(await findLyrics({ title: item.video.title, channel: item.video.channel, duration: item.video.duration })));
  } catch (err) {
    console.warn(`Letra: falha ao buscar "${item.video.title}": ${err.message}`);
    save(null, 'error');
  } finally {
    lyricsInFlight.delete(item.id);
  }
}

/** Legendas do vídeo no YouTube (spec 018). Se a consulta falhar, a TV descobre quando ele tocar. */
async function fetchCaptionsFor(item) {
  if (item.captions && item.video.duration) return;
  try {
    const { duration, captions } = await videoDetails(item.video.videoId);
    store.setVideoDuration(item.id, duration);
    store.setCaptions(item.id, captions);
  } catch (err) {
    console.warn(`Legenda: não consegui consultar "${item.video.title}": ${err.message}`);
  }
}

/** Letra japonesa guardada antes da spec 021: converte. */
async function romanizeStored(item) {
  const old = item?.lyrics;
  if (!needsRomaji(old)) return;
  const lyrics = await romanize(old);
  if (lyrics.romaji && store.findItem(item.id)?.lyrics === old) store.setLyrics(item.id, lyrics);
}

/** Letra guardada antes da spec 015: procura a mesma letra com o tempo por palavra. */
async function upgradeLyrics(item) {
  await romanizeStored(item);
  const old = item.lyrics;
  if (!old?.synced?.length || old.timing === 'words') return;
  try {
    const lyrics = await romanize(await findLyrics({ title: item.video.title, channel: item.video.channel, duration: item.video.duration }));
    // Se alguém trocou a letra enquanto isso, vale a escolha da pessoa.
    if (lyrics?.timing === 'words' && sameLyrics(old, lyrics) && store.findItem(item.id)?.lyrics?.id === old.id) store.setLyrics(item.id, lyrics);
  } catch { /* continua com a letra que já tinha */ }
}

// ---------- HTTP ----------
app.disable('x-powered-by');
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));
app.get('/lyrics-style.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'lyrics-style.js')));
app.get('/lyrics-paint.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'lyrics-paint.js')));
app.get('/stems-sync.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'stems-sync.js')));
app.get('/burned-lyrics.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'burned-lyrics.js')));
app.get('/karaoke.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'karaoke.js')));
app.get('/captions.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'captions.js')));
app.get('/stem-models.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'stem-models.js')));
app.get('/away.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'away.js')));
app.get('/queue-eta.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'queue-eta.js')));
app.get('/audio-source.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'audio-source.js')));
app.get('/browser.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'browser.js')));
app.get('/title.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'title.js')));
// Mudança de tom no navegador da TV (spec 009): AudioWorklet + WASM num arquivo só.
app.get('/pitch-shift.js', (_req, res) => res.type('text/javascript').sendFile(fileURLToPath(import.meta.resolve('signalsmith-stretch'))));
app.get('/tv', (_req, res) => res.sendFile(path.join(ROOT, 'public', 'tv.html')));

app.get('/api/info', async (req, res) => {
  const urls = urlsFor(PORT);
  // O QR leva o IP: funciona também nos celulares que não entendem nomes .local (spec 010, RF-005).
  res.json({
    urls, qr: await qrDataUrl(urls[0]), warnings: networkWarnings,
    friendlyUrl: friendlyUrl(), name: address.name, nameError: address.error, canRename: isLoopback(req.socket.remoteAddress),
  });
});

// Extensão opcional (spec 020). Só o próprio computador vê o caminho e abre a pasta.
app.get('/api/extensao', (req, res) => {
  const local = isLoopback(req.socket.remoteAddress);
  res.json({ local, dir: local ? extensionDir(HOME) : null });
});
// O corpo em JSON impede que outro site dispare isto pelo navegador.
app.post('/api/extensao/abrir', express.json(), (req, res) => {
  if (!isLoopback(req.socket.remoteAddress) || !req.is('json')) return res.sendStatus(403);
  const dir = copyExtension(path.join(ROOT, 'extensao'), HOME);
  const commands = openCommands(process.platform, dir, req.body?.browser);
  for (const [cmd, args] of process.env.KARAOKE_ABRIR === '0' ? [] : commands) {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {}); // a página também mostra o caminho
    child.unref();
  }
  res.json({ page: commands.length > 1 });
});

app.get('/api/state', (_req, res) => res.json(fullState()));

// Faixas separadas (spec 007), uma pasta por vídeo e som (spec 023). Só chaves válidas e só as duas faixas.
app.get('/stems/:key/:file', (req, res) => {
  const { key, file } = req.params;
  const stem = file.replace(/\.ogg$/, '');
  if (!parseStemKey(key) || !STEM_NAMES.includes(stem) || file !== `${stem}.ogg` || !stems.isReady(key)) return res.sendStatus(404);
  res.type('audio/ogg').sendFile(stems.filePath(key, stem), { maxAge: '1h' }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
});

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 200);
  if (!q) return res.status(400).json({ error: 'Digite o nome de uma música' });
  try {
    const results = await searchVideos(q, { karaoke: req.query.karaoke === '1' });
    res.json({ results });
  } catch (err) {
    console.warn(`Busca falhou: ${err.message}`);
    res.status(502).json({ error: 'Não consegui buscar no YouTube agora. Tente de novo ou cole o link do vídeo.' });
  }
});

app.get('/api/video', async (req, res) => {
  const video = await resolveVideo(String(req.query.url || ''));
  if (!video) return res.status(400).json({ error: 'Link do YouTube inválido' });
  res.json({ video });
});

app.get('/api/lyrics/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 200);
  if (!q) return res.status(400).json({ error: 'Digite artista e música' });
  try {
    res.json({ results: await searchLyrics(q) });
  } catch (err) {
    res.status(502).json({ error: 'Não consegui buscar letras agora.' });
  }
});

// ---------- Socket.IO ----------
io.on('connection', (socket) => {
  socket.on('hello', ({ role } = {}) => {
    if (role === 'tv') {
      if (!tvs.includes(socket.id)) tvs.push(socket.id);
      broadcast();
    } else {
      socket.join('phones');
      socket.emit('state', fullState());
    }
  });

  socket.on('disconnect', () => {
    const i = tvs.indexOf(socket.id);
    if (i < 0) return;
    tvs.splice(i, 1);
    if (i === 0) store.tvGone();
    broadcast();
  });

  const safe = (fn) => (...args) => {
    const ack = typeof args.at(-1) === 'function' ? args.pop() : null;
    try {
      const out = fn(...args);
      ack?.({ ok: true, ...(out || {}) });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  };

  socket.on('queue:add', safe(({ video, singer, sound, separate } = {}) => {
    const item = store.add(video, singer, { sound: stems.allowed(soundOf({ sound, separate })) });
    stems.retry(stemKey(item.video.videoId, item.sound));
    fetchArtistFor(item);
    fetchLyricsFor(item);
    return { item };
  }));
  socket.on('queue:readd', safe(({ historyId, singer, sound } = {}) => {
    const item = store.readd(historyId, singer, { sound: sound && stems.allowed(sound) });
    stems.retry(stemKey(item.video.videoId, item.sound));
    fetchArtistFor(item);
    if (item.lyricsStatus === 'pending') fetchLyricsFor(item);
    else { upgradeLyrics(item); fetchCaptionsFor(item); }
    return { item };
  }));
  socket.on('queue:remove', safe(({ id } = {}) => store.remove(id)));
  socket.on('queue:move', safe(({ id, to } = {}) => store.move(id, to)));
  socket.on('singer:away', safe(({ singer, away } = {}) => store.setAway(singer, Boolean(away))));

  socket.on('player:play', safe(() => { store.setStatus('playing'); tvCommand('play'); }));
  socket.on('player:pause', safe(() => { store.setStatus('paused'); tvCommand('pause'); }));
  socket.on('player:restart', safe(() => { store.restart(); tvCommand('restart'); sendPosition(); }));
  socket.on('player:seek', safe(({ id, to, delta } = {}) => {
    const position = store.seek(id, { to, delta });
    tvCommand('seek', { itemId: id, position });
    sendPosition();
    return { position };
  }));
  socket.on('player:skip', safe(() => { store.next(); }));

  socket.on('lyrics:offset', safe(({ delta } = {}) => store.shiftLyrics(delta)));
  socket.on('lyrics:style', safe((change = {}) => ({ style: store.updateLyricsStyle(change) })));
  socket.on('mix:set', safe((change = {}) => ({ mix: store.setMix(change) })));
  socket.on('tone:set', safe(({ id, step, tone } = {}) => ({ tone: store.setTone(id, { step, tone }) })));
  // Só a banda, banda com coro ou original, por item ("Tocar já" = passar para original).
  socket.on('queue:audio', safe(({ id, sound } = {}) => {
    if (sound !== 'original' && !stems.enabled) throw new Error('A separação de voz não está instalada neste computador');
    if (sound === 'choir' && !stems.choir) throw new Error('A banda com coro está desligada neste computador');
    const item = store.setSound(id, sound);
    stems.retry(stemKey(item.video.videoId, item.sound));
    return { item };
  }));
  socket.on('queuePanel:set', safe(({ mode } = {}) => ({ mode: store.setPanel(mode) })));
  socket.on('queuePanel:cycle', safe(() => ({ mode: store.cyclePanel() })));
  // Só o computador do karaokê troca o endereço: no meio da festa, isso derrubaria quem digitou o antigo.
  socket.on('address:rename', ({ name } = {}, ack) => {
    const done = (r) => typeof ack === 'function' && ack(r);
    if (!isLoopback(socket.handshake.address)) return done({ ok: false, error: 'Troque o endereço no computador do karaokê' });
    address.rename(name)
      .then(() => done({ ok: true, url: friendlyUrl() }))
      .catch((err) => done({ ok: false, error: err.message }));
  });
  socket.on('lyrics:captions', safe(({ itemId, on, lang } = {}) => store.useCaptions(itemId, { on: Boolean(on), lang })));
  socket.on('lyrics:toggle', safe(() => store.toggleLyrics()));
  socket.on('lyrics:set', (payload = {}, ack) => {
    const { itemId, lyricsId } = payload;
    const done = (r) => typeof ack === 'function' && ack(r);
    if (lyricsId == null) { store.chooseLyrics(itemId, null); return done({ ok: true }); }
    getLyricsById(lyricsId).then(romanize)
      .then((lyrics) => { const ok = Boolean(lyrics) && store.chooseLyrics(itemId, lyrics); store.revealLyrics(itemId); done({ ok }); })
      .catch((err) => done({ ok: false, error: err.message }));
  });

  // Somente a TV principal informa o andamento do vídeo.
  socket.on('tv:captions', ({ itemId, tracks } = {}) => {
    if (isPrimaryTv(socket) && !store.findItem(itemId)?.captions) store.setCaptions(itemId, tracks);
  });
  socket.on('tv:ended', ({ itemId } = {}) => { if (isPrimaryTv(socket)) store.finish(itemId); });
  socket.on('tv:error', ({ itemId, code } = {}) => {
    if (!isPrimaryTv(socket)) return;
    const cur = store.state.player.current;
    if (store.finish(itemId)) {
      const why = code === 101 || code === 150 ? 'o dono do vídeo não deixa tocar fora do YouTube' : `o YouTube não conseguiu tocar (erro ${code})`;
      toast(`Pulamos ${shortTitle(cur.video.title)}, de ${cur.singer}: ${why}. Escolha outra versão.`, 'error');
    }
  });
  socket.on('tv:tone-error', safe(({ itemId } = {}) => {
    if (!isPrimaryTv(socket) || store.state.player.current?.id !== itemId) return;
    store.setTone(itemId, { tone: 0 });
    toast(`Esta TV não consegue mudar o tom. Abra a TV neste computador em http://localhost:${PORT}/tv`, 'error');
  }));
  socket.on('tv:progress', ({ itemId, position, duration, status } = {}) => {
    if (!isPrimaryTv(socket)) return;
    if (!store.progress(itemId, Number(position), { duration: Number(duration), moving: status === 'playing' })) return;
    sendPosition();
    if (status === 'playing' || status === 'paused') store.setStatus(status);
    if (status === 'playing' && store.setVideoDuration(itemId, Number(duration))) fetchLyricsFor(store.findItem(itemId));
  });
});

// ---------- Início ----------
// Dois karaokês na mesma pasta de dados estragariam a fila um do outro.
const running = await findRunning(PORTS);
if (running) {
  console.error(`\n❌ O Kajiokê já está aberto: ${urlFor('localhost', running)}/tv\n   Para abrir outro, defina a porta com PORT.\n`);
  process.exit(1);
}
for (const item of [store.state.player.current, ...store.state.queue]) {
  fetchArtistFor(item);
  if (item && (item.lyricsStatus === 'retry' || item.lyricsStatus === 'error')) fetchLyricsFor(item);
  else romanizeStored(item);
}
store.advanceIfIdle();

PORT = await listenOnFirst(http, PORTS);
announce();

async function announce() {
  await address.start();
  const urls = [friendlyUrl(), ...urlsFor(PORT)].filter(Boolean);
  console.log(`\n🎤  Kajiokê ${VERSION} rodando!\n`);
  console.log(`   TV (neste computador): ${urlFor('localhost', PORT)}/tv`);
  console.log(`   Celulares:             ${urls[0]}`);
  for (const u of urls.slice(1)) console.log(`                          ${u}`);
  console.log(stems.enabled ? '   Voz e banda:           separação ligada' : `   Voz e banda:           desligada. ${stems.reason}`);
  if (address.error) console.log(`   Endereço:              ${address.error}`);
  console.log('');
  try { console.log(await qrTerminal(urlsFor(PORT)[0])); } catch { /* terminal sem suporte */ }
  networkWarnings = await checkNetwork({ iface: localAddresses()[0]?.name, port: PORT });
  for (const w of networkWarnings) console.warn(`\n⚠️  ${w}\n`);
}

async function shutdown() {
  stems.stop();
  try { store.saveNow(); } catch { /* ignora */ }
  try { await address.stop(); } catch { /* ignora */ }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
