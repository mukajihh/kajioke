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
import { urlFor, urlsFor, isLoopback, qrDataUrl, qrTerminal, localAddresses, localIps } from './network.js';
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
import { wantedVideoIds, isVideoId, STEM_NAMES } from './stems-plan.js';
import { LOCAL_ONLY, Settings } from './settings.js';
import { Volumes } from './volumes.js';
import { AdminAccess, denied, isLocalRequest } from './admin-access.js';
import { handoff, sharedUpdater } from './updater.js';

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
const dataFile = (name) => path.join(path.dirname(DATA_FILE), name);
// Configurações, volumes de cada música e PIN do admin (spec 024).
const settings = new Settings({ file: dataFile('config.json'), env: process.env });
const volumes = new Volumes({ file: dataFile('volumes.json') });
const pins = new AdminAccess({ file: dataFile('admin.json'), access: handoff()?.access });
// Atualização (spec 025): quem instala ao abrir é scripts/iniciar.js; aqui, o que o admin vê e pede.
const updater = sharedUpdater({ root: ROOT, home: HOME });
updater.onChange = () => pushAdmin();
const UPDATE_AGAIN_MS = 60 * 60 * 1000;
const store = new Store({ file: DATA_FILE, settings, volumes, onChange: () => broadcast() });
// Separação de voz e banda (spec 007): opcional, desligada se faltar alguma ferramenta.
const stems = new StemsService({ root: ROOT, home: HOME, dir: dataFile('stems'), model: settings.all.model, maxGb: settings.all.maxGb, onChange: () => broadcast(),
  onWords: (videoId, lyricsId, found) => store.setVoiceTiming(videoId, lyricsId, found) });
// Endereço amigável, ex.: kajioke.local (spec 010). As TVs recarregam o endereço quando ele muda.
const address = new AddressService({ file: dataFile('endereco.json'), onChange: () => io.emit('address:changed') });
const friendlyUrl = () => (address.host ? urlFor(address.host, PORT) : null);

/** Estado para as telas. O tempo por palavra (spec 015) é grande e só a TV usa, na música atual. */
function fullState({ words = false } = {}) {
  const { queue, player, history, away } = store.state;
  return {
    queue: queue.map(withoutWords), away, history: history.map(withoutWords),
    player: words ? player : { ...player, current: withoutWords(player.current) },
    stems: stems.publicState(),
    settings: settings.all, version: VERSION,
  };
}

// ---------- Admin (spec 024) ----------
const isLocal = (remote, headers) => isLocalRequest({ address: remote, headers }, { ips: localIps(), names: [address.host].filter(Boolean) });
/** Conferido a cada pedido: trocar o PIN ou fechar o admin para celulares vale na hora. */
function accessOf({ data: { local, token } }) {
  return { local, admin: local || (settings.all.phoneAdmin && pins.has(token)) };
}
let tvExtension = null; // a TV principal esconde as sugestões do YouTube? null = não se sabe

function adminState({ data: { local } }) {
  const roles = [...io.sockets.sockets.values()].map((s) => s.data.role);
  return {
    version: VERSION, tvs: tvs.length, phones: roles.filter((r) => r === 'phone').length, tvExtension,
    settings: settings.all, locked: Object.fromEntries(Object.entries(settings.locked).map(([k, l]) => [k, l.by])),
    stems: { ...stems.adminState(), usedBytes: stems.usedBytes() },
    platform: process.platform, local, update: updater.publicState(),
    ...(local && { drawnPin: pins.drawn }), // o definido por alguém não dá para ler
  };
}
let adminTimer = null;
/** Junta mudanças próximas: o andamento da separação muda várias vezes por segundo. */
function pushAdmin() {
  adminTimer ||= setTimeout(() => {
    adminTimer = null;
    for (const s of io.sockets.sockets.values()) if (s.data.role === 'admin' && accessOf(s).admin) s.emit('admin:state', adminState(s));
  }, 200);
}

// ---------- TVs: a primeira conectada é a principal (controla o avanço) ----------
const tvs = []; // socket ids em ordem de chegada
const isPrimaryTv = (socket) => tvs[0] === socket.id;

function broadcast() {
  stems.sync(wantedVideoIds(store.state), voiceJobs(store.state));
  io.to('phones').emit('state', fullState());
  const s = fullState({ words: true });
  for (const id of tvs) io.to(id).emit('state', { ...s, tvPrimary: tvs[0] === id });
  pushAdmin();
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
app.get('/stem-models.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'stem-models.js')));
app.get('/stems-sync.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'stems-sync.js')));
app.get('/burned-lyrics.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'burned-lyrics.js')));
app.get('/karaoke.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'karaoke.js')));
app.get('/captions.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'captions.js')));
app.get('/turns.js', (_req, res) => res.type('text/javascript').sendFile(path.join(ROOT, 'src', 'turns.js')));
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
    version: VERSION, urls, qr: await qrDataUrl(urls[0]), warnings: networkWarnings,
    friendlyUrl: friendlyUrl(), name: address.name, nameError: address.error, canRename: isLocal(req.socket.remoteAddress, req.headers),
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

// Faixas separadas (spec 007). Só ids de vídeo válidos e só as duas faixas.
app.get('/stems/:videoId/:file', (req, res) => {
  const { videoId, file } = req.params;
  const stem = file.replace(/\.ogg$/, '');
  if (!isVideoId(videoId) || !STEM_NAMES.includes(stem) || file !== `${stem}.ogg` || !stems.isReady(videoId)) return res.sendStatus(404);
  res.type('audio/ogg').sendFile(stems.filePath(videoId, stem), (err) => {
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
  socket.data.local = isLocal(socket.handshake.address, socket.handshake.headers);
  socket.data.token = socket.handshake.auth?.token;

  /** Todo pedido passa pela permissão (spec 024). `fn` pode devolver dados para a resposta ou uma promessa. */
  const on = (event, fn) => socket.on(event, async (...args) => {
    const ack = typeof args.at(-1) === 'function' ? args.pop() : () => {};
    const payload = args[0] ?? {};
    try {
      const id = payload.id ?? payload.itemId;
      const why = denied(event, accessOf(socket), settings.all, { singer: payload.singer, item: store.state.queue.find((i) => i.id === id) });
      if (why) throw new Error(why);
      ack({ ok: true, ...((await fn(payload)) || {}) });
    } catch (err) {
      ack({ ok: false, error: err.message });
    }
  });

  on('hello', ({ role }) => {
    socket.data.role = role === 'tv' ? 'tv' : 'phone';
    if (role === 'tv') {
      if (!tvs.includes(socket.id)) tvs.push(socket.id);
      broadcast();
    } else {
      socket.join('phones');
      socket.emit('state', fullState());
      pushAdmin();
    }
    return { admin: accessOf(socket).admin };
  });

  socket.on('disconnect', () => {
    pushAdmin();
    const i = tvs.indexOf(socket.id);
    if (i < 0) return;
    tvs.splice(i, 1);
    if (!tvs.length) tvExtension = null;
    if (i === 0) store.tvGone();
    broadcast();
  });

  on('queue:add', ({ video, singer, separate }) => {
    const item = store.add(video, singer, { separate: Boolean(separate) && stems.enabled });
    stems.retry(item.video.videoId);
    fetchArtistFor(item);
    fetchLyricsFor(item);
    return { item };
  });
  on('queue:readd', ({ historyId, singer, separate }) => {
    const item = store.readd(historyId, singer, { separate: separate == null ? undefined : Boolean(separate) && stems.enabled });
    stems.retry(item.video.videoId);
    fetchArtistFor(item);
    if (item.lyricsStatus === 'pending') fetchLyricsFor(item);
    else { upgradeLyrics(item); fetchCaptionsFor(item); }
    return { item };
  });
  on('queue:remove', ({ id }) => store.remove(id));
  on('queue:move', ({ id, to }) => store.move(id, to));
  on('singer:away', ({ singer, away }) => store.setAway(singer, Boolean(away)));

  on('player:play', () => { store.setStatus('playing'); tvCommand('play'); });
  on('player:pause', () => { store.setStatus('paused'); tvCommand('pause'); });
  on('player:restart', () => { store.restart(); tvCommand('restart'); sendPosition(); });
  on('player:seek', ({ id, to, delta }) => {
    const position = store.seek(id, { to, delta });
    tvCommand('seek', { itemId: id, position });
    sendPosition();
    return { position };
  });
  on('player:skip', () => { store.next(); });

  on('lyrics:offset', ({ delta }) => store.shiftLyrics(delta));
  on('lyrics:style', (change) => ({ style: store.updateLyricsStyle(change) }));
  on('mix:set', (change) => ({ mix: store.setMix(change) }));
  on('tone:set', ({ id, step, tone }) => ({ tone: store.setTone(id, { step, tone }) }));
  // Áudio original × voz e banda separadas, por item ("Tocar já" = passar para original).
  on('queue:audio', ({ id, separate }) => {
    if (separate && !stems.enabled) throw new Error('A separação de voz não está instalada neste computador');
    const item = store.setSeparate(id, separate);
    if (separate) stems.retry(item.video.videoId);
    return { item };
  });
  on('queuePanel:set', ({ mode }) => ({ mode: store.setPanel(mode) }));
  on('queuePanel:cycle', () => ({ mode: store.cyclePanel() }));
  // Só o computador do karaokê troca o endereço: no meio da festa, isso derrubaria quem digitou o antigo.
  on('address:rename', async ({ name }) => { await address.rename(name); return { url: friendlyUrl() }; });
  on('lyrics:captions', ({ itemId, on: use, lang }) => store.useCaptions(itemId, { on: Boolean(use), lang }));
  on('lyrics:toggle', () => store.toggleLyrics());
  on('lyrics:set', async ({ itemId, lyricsId }) => {
    if (lyricsId == null) { store.chooseLyrics(itemId, null); return; }
    const lyrics = await romanize(await getLyricsById(lyricsId));
    if (!lyrics || !store.chooseLyrics(itemId, lyrics)) throw new Error('Não deu para trocar a letra');
    store.revealLyrics(itemId);
  });

  // ---------- Admin (spec 024) ----------
  on('admin:hello', () => {
    const { local, admin } = accessOf(socket);
    if (!admin) return { admin, closed: !settings.all.phoneAdmin };
    socket.data.role = 'admin';
    socket.join(['phones', 'admins']);
    socket.emit('state', fullState());
    socket.emit('admin:state', adminState(socket));
    if (Date.now() - updater.checkedAt > UPDATE_AGAIN_MS) updater.check(10000);
    return { admin, local };
  });
  on('admin:enter', ({ pin }) => {
    if (!settings.all.phoneAdmin) throw new Error('O admin está fechado para celulares');
    socket.data.token = pins.enter(pin, socket.handshake.address);
    return { token: socket.data.token };
  });
  on('admin:set', (change) => {
    if (!socket.data.local && Object.keys(change).some((k) => LOCAL_ONLY.includes(k))) throw new Error('Isto só muda no computador do Kajiokê');
    const before = settings.all;
    const now = store.setSettings(change);
    if ('model' in change) stems.setModel(now.model); // o mesmo de novo: tenta baixar outra vez, se falhou
    if (now.maxGb !== before.maxGb) stems.setMaxGb(now.maxGb);
    if (now.phoneAdmin !== before.phoneAdmin) { pins.revoke(); io.emit('admin:out'); }
  });
  on('admin:lyrics', ({ show }) => store.showLyrics(show));
  on('admin:newParty', () => { store.newParty(); });
  on('admin:clearStems', () => { stems.clear(); });
  on('admin:checkUpdate', () => { updater.check(10000); });
  on('admin:update', () => updateNow());
  on('admin:pin', ({ pin }) => { pins.setPin(pin); io.emit('admin:out'); pushAdmin(); });

  // Somente a TV principal informa o andamento do vídeo.
  on('tv:captions', ({ itemId, tracks }) => {
    if (isPrimaryTv(socket) && !store.findItem(itemId)?.captions) store.setCaptions(itemId, tracks);
  });
  on('tv:ended', ({ itemId }) => { if (isPrimaryTv(socket)) store.finish(itemId); });
  on('tv:error', ({ itemId, code }) => {
    if (!isPrimaryTv(socket)) return;
    const cur = store.state.player.current;
    if (store.finish(itemId)) {
      const why = code === 101 || code === 150 ? 'o dono do vídeo não deixa tocar fora do YouTube' : `o YouTube não conseguiu tocar (erro ${code})`;
      toast(`Pulamos ${shortTitle(cur.video.title)}, de ${cur.singer}: ${why}. Escolha outra versão.`, 'error');
    }
  });
  on('tv:tone-error', ({ itemId }) => {
    if (!isPrimaryTv(socket) || store.state.player.current?.id !== itemId) return;
    store.setTone(itemId, { tone: 0 });
    toast(`Esta TV não consegue mudar o tom. Abra a TV neste computador em http://localhost:${PORT}/tv`, 'error');
  });
  on('tv:extension', ({ active }) => { if (isPrimaryTv(socket)) { tvExtension = Boolean(active); pushAdmin(); } });
  on('tv:progress', ({ itemId, position, duration, status }) => {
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
  console.log(`   Admin:                 ${urlFor('localhost', PORT)}/admin`);
  if (!settings.all.phoneAdmin) console.log('                          Fechado para celulares');
  else console.log(`   Admin no celular:      ${urls[0]}/admin, ${pins.drawn ? `com o PIN ${pins.drawn} (sorteado, muda a cada abertura)` : 'com o PIN que você definiu'}`);
  console.log('');
  try { console.log(await qrTerminal(urlsFor(PORT)[0])); } catch { /* terminal sem suporte */ }
  // Pelo código, só avisa: os arquivos do projeto não são tocados.
  if (!updater.layout && settings.all.autoUpdate) updater.check().then((u) => { if (u) console.log(`Há uma versão nova do Kajiokê, a ${u.version}: ${u.notes}`); });
  networkWarnings = await checkNetwork({ iface: localAddresses()[0]?.name, port: PORT });
  for (const w of networkWarnings) console.warn(`\n⚠️  ${w}\n`);
}

async function stopAll() {
  stems.stop();
  try { store.saveNow(); volumes.saveNow(); } catch { /* ignora */ }
  try { await address.stop(); } catch { /* ignora */ }
}
async function shutdown() {
  await stopAll();
  process.exit(0);
}

/** Pedido no admin (spec 025): baixa com a festa andando e só então fecha, troca e abre de novo. */
async function updateNow() {
  if (!updater.latest) throw new Error('Este Kajiokê já está na última versão');
  const blocked = updater.blocked();
  if (blocked) throw new Error(blocked);
  if (updater.status !== 'idle' || !updater.lock()) throw new Error('A atualização já começou');
  updater.download().then(async (file) => {
    io.emit('updating', { version: updater.latest.version });
    await new Promise((r) => setTimeout(r, 300)); // o aviso chega às telas antes de a conexão cair
    await stopAll();
    io.close();
    http.closeAllConnections();
    await new Promise((r) => { if (http.listening) http.once('close', r); else r(); });
    await updater.install(file, { byAdmin: true, access: pins.access() });
  }).catch((err) => {
    updater.unlock();
    if (http.listening) return console.warn(err.message); // o admin já mostra o motivo
    console.error(`\n❌ Não deu para atualizar: ${err.message}. Abra o Kajiokê de novo.\n`);
    setTimeout(() => process.exit(1), 60000);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
