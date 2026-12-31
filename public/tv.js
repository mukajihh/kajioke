/* global io, K, YT */
import { TRANSITION, etaList, minutesLabel } from '/queue-eta.js';
import { activeQueue } from '/away.js';
import { songLabel, songParts } from '/title.js';
import { paintedUntil, originalAt, originalLine } from '/lyrics-paint.js';
import { audioSource } from '/audio-source.js';
import { createVideoClock, createTrackSync } from '/stems-sync.js';
import { captionFor as captionOf, captionLabel } from '/captions.js';
import { browserOf, extensionActive } from '/browser.js';

const { $, esc, icon, setHtml } = K;
const $$ = (sel) => document.querySelectorAll(sel);
const socket = io();
const LYRICS_LEAD = 0.15; // mostra a linha um pouquinho antes para dar tempo de ler

let state = null;
const nextScreenMs = () => (state?.settings?.countdown ?? TRANSITION) * 1000; // o admin pode mudar (spec 024)
const captionFor = (item) => captionOf(item, { allowAuto: state?.settings?.autoCaptions !== false });
let primary = false;
let started = false;
let player = null;
let playerReady = false;
let loadedId = null;     // id do item da fila carregado no player
let transitionTimer = null;
let countdownTimer = null;

// Carrega já as letras da festa, para o nome e a letra nunca aparecerem com outra fonte.
for (const f of ['800 1em "Barlow Condensed"', '700 1em "Barlow Condensed"', '700 1em "Barlow Semi Condensed"', '600 1em "Barlow"']) document.fonts.load(f).catch(() => {});

// ---------- Cards do fim do vídeo (spec 020) ----------
let cardsHidden = null; // null = não se sabe. O admin mostra (spec 024)
function reportCards() { if (cardsHidden != null) socket.emit('tv:extension', { active: cardsHidden }); }
// O atalho da tela inicial só aparece no computador do karaokê, enquanto a extensão opcional não está ativa.
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  const browser = browserOf(navigator.userAgent, { brave: Boolean(navigator.brave) });
  if (browser) extensionActive(browser).then((on) => { $('#no-cards').classList.toggle('hidden', on); cardsHidden = on; reportCards(); });
}

// ---------- Endereço e QR ----------
let addressName = '';
function loadInfo() {
  fetch('/api/info').then((r) => r.json()).then(({ urls, qr, warnings = [], friendlyUrl, name, nameError, canRename }) => {
    for (const id of ['#qr', '#qr-small', '#qr-sheet', '#qr-corner']) $(id).src = qr;
    const bare = (url) => url.replace(/^http:\/\//, '');
    const u = bare(friendlyUrl || urls[0]);
    $('#url').textContent = u; $('#url-small').textContent = u; $('#url-sheet').textContent = u;
    // Nome escolhido (spec 010), com o IP embaixo para celulares que não entendem ".local".
    addressName = name;
    $('#btn-rename').classList.toggle('hidden', !canRename);
    $('#url-alt').textContent = friendlyUrl ? `Não abriu? ${bare(urls[0])}` : nameError || '';
    $('#url-alt').classList.toggle('hidden', !friendlyUrl && !nameError);
    // Aviso de rede (spec 003): ex. Wi-Fi como Pública no Windows.
    $('#net-warning-text').textContent = warnings[0] || '';
    $('#net-warning').classList.toggle('hidden', !warnings.length);
  }).catch(() => {});
}
loadInfo();
setTimeout(loadInfo, 6000);      // a checagem de rede termina logo depois do início
setInterval(loadInfo, 60000);
socket.on('address:changed', loadInfo);

// Trocar o nome do endereço (spec 010): só aparece no computador do karaokê.
function showRename(open) {
  $('#rename-form').classList.toggle('hidden', !open);
  $('#address').classList.toggle('hidden', open);
  renameMessage('');
  if (!open) return;
  $('#rename-input').value = String(addressName).replace(/\.local$/, '');
  $('#rename-input').select();
}
function renameMessage(text) {
  $('#rename-msg').textContent = text || 'Letras, números e hífen';
}
$('#btn-rename').addEventListener('click', () => showRename(true));
$('#rename-cancel').addEventListener('click', () => showRename(false));
$('#rename-form').addEventListener('keydown', (e) => {
  e.stopPropagation(); // as letras são atalhos da TV
  if (e.key === 'Escape') showRename(false);
});
$('#rename-form').addEventListener('submit', (e) => {
  e.preventDefault();
  $('#rename-save').disabled = true;
  renameMessage('Verificando se o nome está livre…');
  socket.timeout(8000).emit('address:rename', { name: $('#rename-input').value }, (err, r) => {
    $('#rename-save').disabled = false;
    if (err || !r.ok) return renameMessage(`${err ? 'O karaokê não respondeu. Tente de novo.' : r.error}`);
    showRename(false);
    loadInfo();
  });
});

// ---------- YouTube IFrame API ----------
const tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(tag);

// ---------- Legenda do YouTube (spec 018) ----------
// Desligada por padrão, porque a letra do karaokê já aparece por cima. Entra quando não há letra ou quando alguém escolhe.
const PROBE_MS = 6000;
let probeUntil = 0; // até quando esperar o player dizer quais legendas o vídeo tem (o servidor não conseguiu consultar)

function currentCaption() {
  const cur = state?.player.current;
  return started && playerReady && cur && loadedId === cur.id && K.lyricsOn(state.player) ? captionFor(cur) : null;
}
let captionsOn = null; // `${item}:${idioma}:${tamanho}` já pedido ao player
function applyCaptions() {
  if (!player || !playerReady) return;
  const track = currentCaption();
  document.body.classList.toggle('yt-captions', Boolean(track));
  try {
    if (track) {
      const st = state.player.lyricsStyle?.size ?? 1;
      const size = st < 0.9 ? 1 : st > 1.2 ? 3 : 2; // de 1 a 3 no player: a TV é vista de longe
      const key = `${loadedId}:${track.lang}:${size}`;
      // Cada pedido faz o YouTube mostrar um exemplo da legenda por alguns segundos: não repete à toa.
      if (captionsOn === key && player.getOption?.('captions', 'track')?.languageCode === track.lang) return;
      if (captionsOn !== key) player.loadModule?.('captions');
      captionsOn = key;
      player.setOption?.('captions', 'track', { languageCode: track.lang });
      player.setOption?.('captions', 'fontSize', size);
      return;
    }
    captionsOn = null;
    player.setOption?.('captions', 'track', {});
    player.setOption?.('cc', 'track', {});
    if (Date.now() < probeUntil) return player.loadModule?.('captions');
    player.unloadModule?.('captions');
    player.unloadModule?.('cc');
  } catch { /* nem todo vídeo tem o módulo de legendas */ }
}
function reportCaptions(last) {
  const cur = state?.player.current;
  if (!probeUntil || !cur || cur.id !== loadedId) return;
  const tracks = (player.getOption?.('captions', 'tracklist') || []).map((t) => ({ lang: t.languageCode, name: t.displayName || t.languageName, auto: t.kind === 'asr' }));
  if (!tracks.length && !last) return;
  probeUntil = 0;
  if (primary) socket.emit('tv:captions', { itemId: loadedId, tracks });
  applyCaptions();
}
function probeCaptions() {
  probeUntil = 0;
  const cur = state?.player.current;
  if (!cur || cur.captions) return;
  probeUntil = Date.now() + PROBE_MS;
  const id = loadedId;
  setTimeout(() => { if (id === loadedId) reportCaptions(true); }, PROBE_MS);
}

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, cc_load_policy: 0, cc_lang_pref: 'none', hl: 'pt-BR',
      kajioke: 1 /* marca o player para a extensão opcional (spec 020) */ },
    events: {
      onReady: () => { playerReady = true; sync(); },
      onApiChange: () => { reportCaptions(false); applyCaptions(); },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING) applyCaptions();
        if (e.data === YT.PlayerState.ENDED && primary && loadedId) socket.emit('tv:ended', { itemId: loadedId });
      },
      onError: (e) => {
        if (primary && loadedId) socket.emit('tv:error', { itemId: loadedId, code: e.data });
      },
    },
  });
};

// ---------- Tela cheia ----------
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function updateFsButton() {
  const on = Boolean(document.fullscreenElement);
  for (const b of $$('[data-fullscreen]')) setHtml(b, on ? `${icon('minimize')}Sair da tela cheia` : `${icon('maximize')}Tela cheia`);
}
$$('[data-fullscreen]').forEach((b) => b.addEventListener('click', toggleFullscreen));
document.addEventListener('fullscreenchange', updateFsButton);
updateFsButton();

$('#btn-start').addEventListener('click', () => {
  started = true;
  unlockStems();
  $('#start').classList.add('hidden');
  document.documentElement.requestFullscreen?.().catch(() => {});
  sync();
});

// ---------- Socket ----------
socket.on('connect', () => socket.emit('hello', { role: 'tv' }));
socket.on('state', (s) => {
  state = s;
  if (s.tvPrimary && !primary) reportCards();
  primary = Boolean(s.tvPrimary);
  $('#secondary').classList.toggle('hidden', primary);
  sync();
});
socket.on('player:command', ({ action, itemId, position }) => {
  if (!playerReady || !loadedId) return;
  if (action === 'seek' && itemId === loadedId) seekPlayer(position);
  if (action === 'play') player.playVideo();
  if (action === 'pause') player.pauseVideo();
  if (action === 'restart') { seekPlayer(0); player.playVideo(); }
  showPlaybar();
});
let toastTimer;
function showToast(message) {
  const el = $('#toast');
  $('#toast-text').textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 6000);
}
socket.on('updating', () => showToast('O Kajiokê está se atualizando e volta em instantes'));
socket.on('toast', ({ message }) => showToast(message));

// ---------- Ponto da música (spec 011) ----------
// Logo depois do seekTo, o player ainda devolve o tempo antigo: até ele chegar, vale o ponto pedido.
const SEEK_SETTLE_MS = 4000;
let pendingSeek = null; // { to, until }
function seekPlayer(to) {
  pendingSeek = { to, until: Date.now() + SEEK_SETTLE_MS };
  stemsHeld = false;
  player.seekTo(to, true);
  stemsTick();
  renderPlaybar();
}
function playerTime() {
  const t = player.getCurrentTime?.() || 0;
  if (!pendingSeek) return t;
  const arrived = t > pendingSeek.to - 1 && t < pendingSeek.to + 3;
  if (arrived || Date.now() > pendingSeek.until) { pendingSeek = null; return t; }
  return pendingSeek.to;
}

// ---------- Sincroniza a tela com o estado ----------
function sync() {
  if (!state) return;
  const cur = state.player.current;
  renderCorner();
  if (!started || !playerReady) return;

  if (!cur) {
    clearTimers();
    if (loadedId) { player.stopVideo(); loadedId = null; }
    show('idle');
    return;
  }
  if (cur.id !== loadedId && !transitionTimer) startTransition(cur);
  // O artista pode ser confirmado durante a contagem.
  else if (transitionTimer && cur.id !== loadedId && !$('#next-screen').classList.contains('waiting')) setNextScreen(cur);
  const caption = currentCaption();
  const key = caption && `${loadedId}:${caption.lang}:${state.player.lyricsStyle?.size}`;
  if (key !== captionKey) { captionKey = key; applyCaptions(); }
}
let captionKey = null; // só mexe no player quando a legenda muda

let songPaint = null;
function startTransition(item) {
  const ms = nextScreenMs();
  clearTimers();
  if (loadedId) player.stopVideo();
  loadedId = null;
  // A música se pinta de amarelo durante a contagem.
  songPaint?.cancel();
  songPaint = $('#next-track').animate([{ '--p': '0%' }, { '--p': '100%' }], { duration: ms, fill: 'forwards' });
  let progressAt = Date.now();
  let lastProgress = '';
  show('next');
  setNextScreen(item); // com a tela visível, para medir o título
  updateSheetVisibility();
  let left = Math.round(ms / 1000);
  $('#next-count').textContent = left;
  countdownTimer = setInterval(() => { left -= 1; $('#next-count').textContent = Math.max(left, 0); }, 1000);
  transitionTimer = setTimeout(function tryStart() {
    clearTimers();
    const now = state.player.current;
    if (!now) return sync();
    // Alguém pulou durante a contagem: anuncia quem canta de verdade.
    if (now.id !== item.id) return startTransition(now);
    // Voz e banda ainda separando: espera aqui enquanto a separação avança (spec 007, RF-010).
    const progress = JSON.stringify(state.stems?.items);
    if (progress !== lastProgress) { lastProgress = progress; progressAt = Date.now(); }
    if (K.waitingStems(state, now) && Date.now() - progressAt < STEMS_STALLED_MS) {
      showStemsWait(now);
      transitionTimer = setTimeout(tryStart, 500);
      return;
    }
    if (K.waitingStems(state, now)) showToast('A banda está demorando demais. Começamos com a música original, e a banda entra se ficar pronta.');
    else if (now.separate && K.stemInfo(state, now.video.videoId).failed) showToast('Não deu para separar a banda desta música. Tocando a original.');
    loadedId = now.id;
    pendingSeek = null;
    lastLine = null;
    player.loadVideoById({ videoId: now.video.videoId, startSeconds: 0 });
    captionsOn = null;
    probeCaptions();
    applyCaptions();
    setTimeout(applyCaptions, 1500);
    show('video');
    bumpSheet(AUTO_ON_START_MS);
  }, ms);
}

const STEMS_STALLED_MS = 4 * 60 * 1000; // sem nenhum avanço por esse tempo, toca com o áudio original
function showStemsWait(item) {
  const { progress } = K.stemInfo(state, item.video.videoId);
  songPaint?.cancel();
  setNextScreen(item, true);
  $('#next-count').textContent = `${progress}%`;
  K.paint($('#next-track'), progress / 100);
}
/** Contagem e espera da banda: a música em destaque, depois o artista e quem canta. */
function setNextScreen(item, waiting = false) {
  const { track, artist } = songParts(item);
  $('#next-track').textContent = track;
  $('#next-artist').textContent = artist;
  $('#next-artist').classList.toggle('hidden', !artist);
  $('#next-singer').textContent = waiting ? `${item.singer} canta assim que a banda ficar pronta` : `${item.singer} vai cantar`;
  $('#next-screen').classList.toggle('waiting', waiting);
  $('#next-stems').classList.toggle('hidden', !waiting);
  $('#next-foot').classList.toggle('hidden', waiting);
  fitSong();
}
/** Título o maior possível em até 2 linhas. */
function fitSong() {
  const box = $('#next-song');
  const text = $('#next-track');
  for (let fit = 1; fit >= 0.4; fit -= 0.05) {
    box.style.setProperty('--fit', fit);
    if (text.getClientRects().length <= 2 && text.offsetWidth <= box.clientWidth) return;
  }
}
window.addEventListener('resize', fitSong);
$('#btn-skip-wait').addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = state?.player.current;
  if (cur) socket.emit('queue:audio', { id: cur.id, separate: false });
});

function clearTimers() {
  clearTimeout(transitionTimer); transitionTimer = null;
  clearInterval(countdownTimer); countdownTimer = null;
}

function show(which) {
  $('#idle').classList.toggle('hidden', which !== 'idle');
  $('#next-screen').classList.toggle('hidden', which !== 'next');
  document.body.classList.toggle('on-video', which === 'video');
  if (state) renderNow();
}

// ---------- Aparência da letra (spec 005) ----------
function applyLyricsStyle() {
  const st = state?.player.lyricsStyle || { size: 1, shadow: false, position: 'bottom', byWord: true, romaji: true };
  document.documentElement.style.setProperty('--ly-scale', st.size);
  document.body.classList.toggle('ly-center', st.position === 'center');
  document.body.classList.toggle('ly-shadow', Boolean(st.shadow));
  document.body.classList.toggle('ly-whole-line', !st.byWord);
  $('#tc-size').textContent = K.pct(st.size);
  setSwitch('#tc-shadow', st.shadow);
  setSwitch('#tc-position', st.position === 'center');
  setSwitch('#tc-by-word', st.byWord);
  const cur = state?.player.current;
  const caption = captionFor(cur);
  setSwitch('#tc-captions', caption);
  $('#tc-captions').disabled = !cur || cur.captions?.length === 0;
  $('#tc-captions-info').textContent = caption ? captionLabel(caption) : cur?.captions?.length === 0 ? 'este vídeo não tem' : '';
  $$('[data-panel]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.panel === state?.player.queuePanel)));
}
const setSwitch = (sel, on) => $(sel).setAttribute('aria-checked', String(Boolean(on)));
const STYLE_ACTIONS = {
  'size-down': () => socket.emit('lyrics:style', { size: -0.1 }),
  'size-up': () => socket.emit('lyrics:style', { size: 0.1 }),
  shadow: () => socket.emit('lyrics:style', { shadow: 'toggle' }),
  position: () => socket.emit('lyrics:style', { position: 'toggle' }),
  'by-word': () => socket.emit('lyrics:style', { byWord: 'toggle' }),
  captions: () => { const cur = state?.player.current; if (cur) socket.emit('lyrics:captions', { itemId: cur.id, on: !captionFor(cur) }); },
  panel: () => socket.emit('queuePanel:cycle'),
};
$$('#menu [data-style]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  STYLE_ACTIONS[b.dataset.style]();
}));
$$('#menu [data-panel]').forEach((b) => b.addEventListener('click', () => socket.emit('queuePanel:set', { mode: b.dataset.panel })));

// Menu do mouse: um painel aberto por vez (spec 012).
function openMenu(name) {
  $$('[data-menu]').forEach((b) => {
    const on = b.dataset.menu === name;
    b.setAttribute('aria-expanded', String(on));
    $(`#menu-${b.dataset.menu}`).classList.toggle('hidden', !on);
  });
}
$$('[data-menu]').forEach((b) => b.addEventListener('click', () => openMenu(b.getAttribute('aria-expanded') === 'true' ? null : b.dataset.menu)));
// Depois do mouse, devolve o foco à página para as teclas voltarem a valer.
$('#menu').addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur()));

// ---------- Voz e banda (spec 007) ----------
// Com as faixas prontas, o vídeo toca mudo e o som vem de dois <audio> presos ao tempo do player.
const stemEls = { vocals: $('#stem-vocals'), band: $('#stem-band') };
const STEM_FILES = { vocals: 'vocals', band: 'instrumental' };
const PAUSED_IF_OFF = 0.04; // s: com o vídeo parado, a faixa parada acompanha o ponto dele
const videoClock = createVideoClock();
const stemSync = { vocals: createTrackSync(), band: createTrackSync() };
const seconds = () => performance.now() / 1000;
let stemsFor = null;       // videoId carregado nos <audio>
let stemsMuted = false;
let stemsLoaded = false;   // as faixas atuais já tocaram ou podem tocar
let stemsBlocked = false;  // o navegador recusou o play das faixas (Safari): o som fica no vídeo até um clique
let stemsFailedFor = null;  // id do item cuja falha já foi avisada
let stemsGraph = null;      // caminho do som em uso; quando muda, as faixas são alinhadas de uma vez
let stemsHeld = false;      // o vídeo ainda não chegou ao ponto pedido: as faixas já foram alinhadas com ele

function stemsVideoId() {
  const cur = state?.player.current;
  if (!started || !playerReady || !cur || !cur.separate || loadedId !== cur.id) return null;
  return K.stemInfo(state, cur.video.videoId).ready ? cur.video.videoId : null;
}

function setYoutubeMuted(on) {
  if (on === stemsMuted || !playerReady) return;
  stemsMuted = on;
  if (on) player.mute(); else player.unMute();
}

/** Volume da música original (spec 014): vale sempre que o som vem do vídeo. */
function applyOriginalVolume() {
  if (!state || !playerReady) return;
  const volume = Math.round((state.player.mix?.original ?? 1) * 100);
  if (player.getVolume() !== volume) player.setVolume(volume);
}

// O Safari só deixa um <audio> tocar sozinho se ele já tocou durante um clique: toca um silêncio nos dois.
const SILENCE = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
function unlockStems() {
  stemsBlocked = false;
  for (const el of Object.values(stemEls)) {
    if (!stemsFor) el.src = SILENCE;
    if (el.paused) el.play().catch(() => {});
  }
}
function onStemRefused(err) {
  if (err.name !== 'NotAllowedError' || stemsBlocked) return;
  stemsBlocked = true;
  showToast('O navegador bloqueou o som da banda. Clique na tela para liberar.');
}
document.addEventListener('click', () => { if (stemsBlocked) unlockStems(); });

function stemsTick() {
  const vid = stemsVideoId();
  if (vid !== stemsFor) {
    stemsFor = vid;
    stemsLoaded = false;
    for (const [k, el] of Object.entries(stemEls)) {
      el.pause();
      el.playbackRate = 1;
      if (vid) { el.src = `/stems/${vid}/${STEM_FILES[k]}.ogg`; el.load(); } else { el.removeAttribute('src'); el.load(); }
    }
  }
  // Depois de prontas, continuam valendo durante uma mudança de ponto (readyState cai enquanto o <audio> busca).
  const els = Object.values(stemEls);
  const broken = Boolean(vid) && els.some((el) => el.error);
  if (broken && stemsFailedFor !== loadedId) {
    stemsFailedFor = loadedId;
    showToast('Este navegador não conseguiu tocar a banda separada. Tocando a música original.');
  }
  if (!vid || broken) stemsLoaded = false;
  else if (els.every((el) => el.readyState >= 2)) stemsLoaded = true;
  const loaded = stemsLoaded && !stemsBlocked;
  // Só tira o som do YouTube quando as faixas já podem tocar (sem buraco de silêncio).
  setYoutubeMuted(loaded);
  if (!loaded) {
    if (stemsBlocked) for (const el of Object.values(stemEls)) el.pause();
    applyOriginalVolume();
    return;
  }

  const mix = state.player.mix || { vocals: 0, band: 1, original: 1 };
  stemEls.vocals.volume = mix.vocals;
  stemEls.band.volume = mix.band;
  // Anúncio ou outro vídeo no player: as faixas esperam.
  const sameVideo = (player.getVideoData?.().video_id || vid) === vid;
  const playing = sameVideo && player.getPlayerState() === YT.PlayerState.PLAYING;
  const ahead = applyTone(state.player.current.tone || 0);
  const realign = toneGraph !== stemsGraph; // o som passou a sair pelo Web Audio, que atrasa: alinha de uma vez
  stemsGraph = toneGraph;
  const now = seconds();
  const reported = playerTime();
  const waiting = Boolean(pendingSeek);
  if (!playing || waiting) videoClock.reset();
  const t = (playing && !waiting ? videoClock.time(now) ?? reported : reported) + ahead;
  const held = waiting && stemsHeld;
  stemsHeld = waiting && playing;
  for (const [k, el] of Object.entries(stemEls)) {
    if (t >= el.duration) { // fim da faixa: play() aqui voltaria ao começo
      if (!el.paused) el.pause();
      continue;
    }
    if (el.seeking) continue; // outra busca agora só atrasaria a que está em andamento
    const off = el.currentTime - t;
    if (!playing) {
      if (!el.paused) el.pause();
      if (Math.abs(off) > PAUSED_IF_OFF) el.currentTime = t;
      continue;
    }
    // Ao voltar a tocar, alinha antes do play; depois, corrige sem que se perceba (src/stems-sync.js).
    if (el.paused || realign || !held) {
      const track = stemSync[k];
      const fix = el.paused ? track.start(t, now) : realign || waiting ? track.seek(t, now) : track.step(el.currentTime, t, now);
      if (fix.seekTo != null) el.currentTime = fix.seekTo;
      if (el.playbackRate !== fix.rate) el.playbackRate = fix.rate;
    }
    if (el.paused) el.play().catch(onStemRefused);
  }
}
setInterval(() => { stemsTick(); renderAudioTag(); }, 200);

/** De onde vem o som agora (spec 019): segue o que se ouve, não o que foi pedido. */
function renderAudioTag() {
  const cur = state?.player.current;
  if (!cur) return;
  const failed = K.stemInfo(state, cur.video.videoId).failed || stemsFailedFor === cur.id || stemsBlocked;
  const { kind, text } = audioSource({ separate: cur.separate, playingStems: stemsMuted, failed });
  for (const el of $$('.audio-tag')) {
    el.dataset.kind = kind;
    if (el.textContent !== text) el.textContent = text;
  }
}
setInterval(() => {
  if (stemsFor && !pendingSeek && player.getPlayerState() === YT.PlayerState.PLAYING) videoClock.sample(player.getCurrentTime() || 0, seconds());
}, 40);

// ---------- Tom (spec 009) ----------
// No tom original o som sai direto dos <audio>. Na primeira mudança, eles passam pelo Web Audio,
// com dois caminhos por faixa: direto (tom 0) e pelo processador de tom (≠ 0).
// O direto tem o mesmo atraso do processador: mudar o tom troca o caminho sem mexer no ponto da música.
let toneGraph = null;      // { ctx, latency, tracks: [{ shifter, direct, shifted }], tone }
let toneStatus = 'off';    // off | loading | ready | failed
let toneFailedFor = null;  // id do item cuja falha já foi avisada

async function loadToneGraph() {
  const ctx = new AudioContext();
  try {
    if (!ctx.audioWorklet) throw new Error('AudioWorklet indisponível (a página precisa estar em localhost ou https)');
    const { default: createShifter } = await import('/pitch-shift.js');
    const shifters = await Promise.all(Object.keys(stemEls).map(() => createShifter(ctx)));
    const latency = await shifters[0].latency();
    // Só liga os <audio> aqui se o contexto estiver mesmo rodando: suspenso, ele deixaria a TV muda.
    await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 2000))]);
    if (ctx.state !== 'running') throw new Error('o navegador não liberou o som');
    const tracks = Object.values(stemEls).map((el, i) => {
      const source = ctx.createMediaElementSource(el);
      const wait = ctx.createDelay(1);
      wait.delayTime.value = latency;
      const direct = ctx.createGain();
      const shifted = ctx.createGain();
      shifted.gain.value = 0;
      source.connect(wait).connect(direct).connect(ctx.destination);
      source.connect(shifters[i]).connect(shifted).connect(ctx.destination);
      return { shifter: shifters[i], direct, shifted, isVoice: el === stemEls.vocals };
    });
    toneGraph = { ctx, latency, tracks, tone: 0 };
    toneStatus = 'ready';
  } catch (err) {
    console.warn(`Tom: não deu para ligar a mudança de tom: ${err.message}`);
    ctx.close().catch(() => {});
    toneStatus = 'failed';
  }
}

/** Aplica o tom às duas faixas e devolve quantos segundos elas precisam tocar adiantadas. */
function applyTone(tone) {
  if (!tone) toneFailedFor = null;
  if (toneStatus === 'off' && tone) { toneStatus = 'loading'; loadToneGraph(); }
  if (toneStatus === 'failed' && tone && toneFailedFor !== loadedId) {
    toneFailedFor = loadedId;
    if (primary) socket.emit('tv:tone-error', { itemId: loadedId });
  }
  if (!toneGraph) return 0;
  const { ctx, latency, tracks } = toneGraph;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (tone !== toneGraph.tone) {
    toneGraph.tone = tone;
    for (const { shifter, direct, shifted, isVoice } of tracks) {
      // Na voz, a compensação de formantes mantém o timbre natural.
      shifter.schedule({ active: tone !== 0, semitones: tone, formantCompensation: isVoice });
      direct.gain.setTargetAtTime(tone ? 0 : 1, ctx.currentTime, 0.015);
      shifted.gain.setTargetAtTime(tone ? 1 : 0, ctx.currentTime, 0.015);
    }
  }
  // outputLatency: do Web Audio até a caixa de som (com o <audio> sozinho, o navegador já desconta).
  return latency + (ctx.outputLatency || 0);
}

$$('#menu [data-tone]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = state?.player.current;
  const step = Number(b.dataset.tone);
  if (cur) socket.emit('tone:set', step ? { id: cur.id, step } : { id: cur.id, tone: 0 });
}));

function renderSound() {
  const cur = state?.player.current;
  const info = cur?.separate ? K.stemInfo(state, cur.video.videoId) : { ready: false };
  const mix = state?.player.mix || { vocals: 0, band: 1, original: 1 };
  $('#tc-sound-on').classList.toggle('hidden', !info.ready);
  $('#tc-sound-off').classList.toggle('hidden', info.ready);
  $('#tc-sound-note').classList.toggle('hidden', !state?.stems?.enabled);
  $('#tc-sound-note').textContent = !cur?.separate ? 'Tocando a música original. Para tirar a voz do artista, use o celular.'
    : info.failed ? 'Não deu para separar esta música. Ela toca com a voz do artista.' : `Preparando a banda: ${info.label}, ${info.progress}%`;
  $('#tc-vocals').textContent = K.pct(mix.vocals);
  $('#tc-band').textContent = K.pct(mix.band);
  $('#tc-original').textContent = K.pct(mix.original);
  setSwitch('#tc-guide', mix.vocals > 0);
  $('#tc-key').textContent = K.keyName(info, cur?.tone);
  $('#tc-tone').textContent = cur?.tone ? K.fmtTone(cur.tone) : '0';
}
function changeMix(kind, step) {
  const mix = state?.player.mix || { vocals: 0, band: 1, original: 1 };
  if (kind === 'guide') return socket.emit('mix:set', { guide: true });
  socket.emit('mix:set', { [kind]: Math.round((mix[kind] + step) * 10) / 10 });
}
$$('#menu [data-mix]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  changeMix(b.dataset.mix, Number(b.dataset.step || 0));
}));

// Menu, barra e cursor aparecem ao mexer o mouse e somem 1 s depois que ele para. Com o mouse em cima deles, ficam.
const MOUSE_MS = 1000;
let mouseTimer;
function wakeMouse() {
  if (!started) return;
  document.body.classList.add('mouse-active');
  clearTimeout(mouseTimer);
  mouseTimer = setTimeout(function hide() {
    if (document.querySelector('#menu:hover, #playbar:hover')) { mouseTimer = setTimeout(hide, MOUSE_MS); return; }
    document.body.classList.remove('mouse-active');
    openMenu(null);
    sheetAutoUntil = 0; // a fila que abriu sozinha sai junto
    updateSheetVisibility();
  }, MOUSE_MS);
}
document.addEventListener('mousemove', wakeMouse);

/** Música, artista e quem canta, nessa ordem de destaque (canto da tela e painel da fila). */
function showPlaying(prefix, item) {
  const { track, artist } = songParts(item);
  $(`#${prefix}-title`).textContent = track;
  $(`#${prefix}-artist`).textContent = artist;
  $(`#${prefix}-artist`).classList.toggle('hidden', !artist);
  $(`#${prefix}-singer`).textContent = item.singer;
}

/** O que está tocando (esquerda) e a próxima pessoa (direita e rodapé da contagem). */
function renderNow() {
  const cur = state.player.current;
  const next = activeQueue(state)[0];
  const onVideo = Boolean(cur) && document.body.classList.contains('on-video');
  $('#now').classList.toggle('hidden', !onVideo);
  $('#corner').classList.toggle('hidden', !onVideo);
  if (cur) {
    showPlaying('now', cur);
  }
  const title = next ? songLabel(next) : 'Escolha uma música pelo celular';
  $('#corner-singer').textContent = next ? `Depois, ${next.singer}` : 'Fila vazia';
  $('#corner-title').textContent = title;
  $('#after').classList.toggle('hidden', !next);
  if (next) {
    $('#after-thumb').src = next.video.thumbnail;
    $('#after-singer').textContent = `Depois, ${next.singer}`;
    $('#after-title').textContent = title;
  }
}
function renderCorner() {
  applyLyricsStyle();
  renderSound();
  renderNow();
  renderSheet();
}

// ---------- Barra de reprodução (spec 011) ----------
const PLAYBAR_MS = 3000;
const seekTo = (change) => { if (loadedId) socket.emit('player:seek', { id: loadedId, ...change }); };
const togglePlay = () => { if (loadedId) socket.emit(state.player.status === 'paused' ? 'player:play' : 'player:pause'); };
const restart = () => { if (loadedId) socket.emit('player:restart'); };
const seekBar = K.seekBar({ input: $('#pb-seek'), now: $('#pb-now'), total: $('#pb-total'), onSeek: (_id, to) => seekTo({ to }) });

let playbarTimer;
function showPlaybar() {
  if (document.body.classList.contains('mouse-active')) return; // com o mouse, a barra já está na tela e some com ele
  document.body.classList.add('playbar-open');
  clearTimeout(playbarTimer);
  playbarTimer = setTimeout(() => document.body.classList.remove('playbar-open'), PLAYBAR_MS);
}
function renderPlaybar() {
  const on = Boolean(started && playerReady && loadedId && loadedId === state?.player.current?.id);
  document.body.classList.toggle('has-video', on);
  const duration = on ? player.getDuration?.() || 0 : 0;
  seekBar.update({ id: on ? loadedId : null, position: on ? playerTime() : 0, duration, enabled: duration > 0 });
  setHtml($('#pb-play-icon'), icon(state?.player.status === 'paused' ? 'play' : 'pause'));
  const part = duration ? playerTime() / duration : 0;
  K.paint($('#now-title'), part);
  K.paint($('#sheet-now-title'), part);
  $('#sheet-now-pos').textContent = K.fmtTime(on ? playerTime() : 0);
  $('#sheet-now-total').textContent = duration ? K.fmtTime(duration) : '';
}
setInterval(renderPlaybar, 250);

// Pular pede um segundo clique: aqui não há o aviso de confirmação do celular.
let skipTimer;
function armSkip(on) {
  clearTimeout(skipTimer);
  $('#pb-skip').classList.toggle('confirm', on);
  $('#pb-skip-text').classList.toggle('hidden', !on);
  if (on) skipTimer = setTimeout(() => armSkip(false), PLAYBAR_MS);
}
$('#pb-skip').addEventListener('click', () => {
  const armed = $('#pb-skip').classList.contains('confirm');
  armSkip(!armed);
  if (armed && loadedId) socket.emit('player:skip');
});
$('#pb-play').addEventListener('click', togglePlay);
$('#pb-restart').addEventListener('click', restart);
$$('#playbar [data-seek]').forEach((b) => b.addEventListener('click', () => seekTo({ delta: Number(b.dataset.seek) })));
// Depois do mouse, devolve o foco à página para as teclas voltarem a valer.
$('#playbar').addEventListener('pointerup', () => setTimeout(() => document.activeElement?.blur()));

const PLAY_KEYS = { ArrowLeft: () => seekTo({ delta: -10 }), ArrowRight: () => seekTo({ delta: 10 }), ' ': togglePlay, Home: restart };
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !loadedId || !PLAY_KEYS[e.key]) return;
  if (e.target.closest?.('button, input, textarea, select')) return;
  e.preventDefault();
  if (e.repeat && !e.key.startsWith('Arrow')) return;
  PLAY_KEYS[e.key]();
});

// ---------- Painel lateral da fila (spec 002) ----------
const SHEET_MAX_ITEMS = 5;
const AUTO_ON_CHANGE_MS = 10000;
const AUTO_ON_START_MS = 15000;
let sheetAutoUntil = 0;
let lastQueueIds = null;
let freshIds = new Set();

function bumpSheet(ms) { sheetAutoUntil = Math.max(sheetAutoUntil, Date.now() + ms); updateSheetVisibility(); }

function renderSheet() {
  const queue = activeQueue(state); // quem está ausente não aparece na TV (spec 022)
  const cur = state.player.current;
  // Detecta mudanças na fila para o modo automático e o destaque de itens novos.
  const ids = queue.map((i) => i.id);
  if (lastQueueIds) {
    const known = new Set(lastQueueIds);
    freshIds = new Set(ids.filter((id) => !known.has(id)));
    if (ids.join() !== lastQueueIds.join()) bumpSheet(AUTO_ON_CHANGE_MS);
  }
  lastQueueIds = ids;

  if (cur) {
    showPlaying('sheet-now', cur);
  }
  $('#sheet-count').textContent = queue.length ? `${queue.length} na fila` : '';
  $('#sheet-empty').classList.toggle('hidden', queue.length > 0);
  setHtml($('#sheet-list'), queue.slice(0, SHEET_MAX_ITEMS).map((i, n) => `
    <li class="${n === 0 ? 'first' : ''} ${freshIds.has(i.id) ? 'fresh' : ''}">
      ${K.thumb(i.video)}
      <p><b>${esc(i.singer)}</b><span>${esc(songLabel(i))}</span></p>
      <strong data-eta="${n}"></strong>
    </li>`).join(''));
  const more = queue.length - SHEET_MAX_ITEMS;
  $('#sheet-more').textContent = more > 0 ? `e mais ${more} música${more > 1 ? 's' : ''}` : '';
  updateEtas();
  renderHistory();
  updateSheetVisibility();
}

function currentPosition() {
  return playerReady && loadedId && loadedId === state?.player.current?.id ? playerTime() : state?.player.position || 0;
}

function updateEtas() {
  if (!state) return;
  const etas = etaList({ ...state, queue: activeQueue(state) }, currentPosition());
  $$('#sheet-list [data-eta]').forEach((el) => { el.textContent = minutesLabel(etas[Number(el.dataset.eta)] || 0); });
}

function updateSheetVisibility() {
  const mode = state?.player.queuePanel || 'hidden';
  // Tela de espera (QR grande): o painel mostra o histórico, se houver e o modo não for "nunca".
  const idleHistory = started && !state?.player.current && !transitionTimer && mode !== 'hidden' && (state?.history.length || 0) > 0;
  // Na contagem, a tela já diz quem vem depois: a fila só fica se for "sempre".
  const onVideo = started && Boolean(state?.player.current) && document.body.classList.contains('on-video');
  const open = idleHistory || (onVideo && mode === 'auto' && Date.now() < sheetAutoUntil) || (started && Boolean(state?.player.current) && mode === 'pinned');
  document.body.classList.toggle('sheet-history', idleHistory);
  document.body.classList.toggle('sheet-open', open);
}

const HIST_MAX_ITEMS = 7;
function renderHistory() {
  setHtml($('#hist-list'), (state.history || []).slice(0, HIST_MAX_ITEMS).map((i) => `
    <li>
      ${K.thumb(i.video)}
      <p><b>${esc(i.singer)}</b><span>${esc([songLabel(i), K.timeAgo(i.playedAt)].filter(Boolean).join(' · '))}</span></p>
      <button class="again" data-id="${esc(i.id)}">De novo</button>
    </li>`).join(''));
}
$('#hist-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.again');
  if (btn) socket.emit('queue:readd', { historyId: btn.dataset.id }, (res) => { if (!res.ok) showToast(res.error); }); // ex.: limite por pessoa
});

setInterval(() => {
  if (!state) return;
  updateEtas();
  renderHistory();
  updateSheetVisibility();
}, 1000);

// Tecla F alterna o modo do painel (oculto → sempre → automático).
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'f') STYLE_ACTIONS.panel();
  else if (k === '+' || k === '=') STYLE_ACTIONS['size-up']();
  else if (k === '-' || k === '_') STYLE_ACTIONS['size-down']();
  else if (k === 's') STYLE_ACTIONS.shadow();
  else if (k === 'p') STYLE_ACTIONS.position();
  else if (k === 'v' && state?.stems?.enabled) changeMix('guide');
});

// ---------- Progresso (só a TV principal informa) ----------
setInterval(() => {
  if (!primary || !playerReady || !loadedId) return;
  const st = player.getPlayerState();
  const status = st === YT.PlayerState.PLAYING ? 'playing' : st === YT.PlayerState.PAUSED ? 'paused' : null;
  socket.emit('tv:progress', { itemId: loadedId, position: playerTime(), duration: player.getDuration() || 0, status });
}, 1000);

// ---------- Letra ----------
// Posição de cada linha relativa à atual (d = índice - atual), em "em" do tamanho da linha atual.
// A anterior e a próxima têm 54/88 do tamanho (spec 012).
const LY_ROLES = {
  '-2': { y: -1.9, s: 0.5, o: 0 },
  '-1': { y: -1.07, s: 0.61, o: 0.75 },
  '0': { y: 0, s: 1, o: 1 },
  '1': { y: 1.07, s: 0.61, o: 1 },
  '2': { y: 1.9, s: 0.5, o: 0 },
};
let lyTrackFor = null;   // id do item cuja letra está montada no trilho
let lySynced = [];       // linhas mostradas: em romaji ou no original (spec 021)
let lyLines = [];        // elementos .ly-line
let lastLine = null;

// Texto com uma cópia amarela por cima, que aparece conforme o canto (spec 015).
function paintable(text, byWord) {
  const span = document.createElement('span');
  span.textContent = text;
  if (byWord) {
    const paint = document.createElement('span');
    paint.className = 'ly-paint';
    paint.setAttribute('aria-hidden', 'true');
    paint.textContent = text;
    span.appendChild(paint);
  }
  return span;
}

function buildTrack(item) {
  const track = $('#ly-track');
  track.innerHTML = '';
  const romaji = state.player.lyricsStyle.romaji;
  lySynced = romaji ? item.lyrics.synced : item.lyrics.synced.map(originalLine);
  document.body.classList.toggle('ly-original', Boolean(romaji && item.lyrics.romaji));
  lyLines = lySynced.map((l) => {
    const div = document.createElement('div');
    div.className = 'ly-line';
    if (l.words) div.classList.add('by-word');
    div.appendChild(paintable(l.text || '♪', l.words));
    if (l.original) { // o original, pequeno, em cima da linha cantada (spec 021)
      const original = document.createElement('small');
      original.lang = item.lyrics.romaji;
      original.appendChild(paintable(l.original.text, l.words));
      div.appendChild(original);
    }
    track.appendChild(div);
    return div;
  });
  lyTrackFor = item.id;
  lastLine = null;
  fitLines();
}

// Linhas longas encolhem para caber na largura (sem quebrar em duas).
let lyFitKey = null;
let lyEdges = null;      // onde termina cada caractere da linha atual e do original (0 a 1 da largura), medido uma vez
function fitLines() {
  lyFitKey = fitKey();
  lyEdges = null;
  const width = $('#ly-track').clientWidth || window.innerWidth;
  for (const el of lyLines) {
    const w = el.firstChild.offsetWidth * 1.03;
    el.style.setProperty('--fit', w > width ? (width / w).toFixed(3) : 1);
  }
}
// Tamanho, sombra (padding), largura da tela e a fonte terminar de carregar mudam a largura das linhas.
function fitKey() {
  return `${state?.player.lyricsStyle?.size}:${document.body.classList.contains('ly-shadow')}:${window.innerWidth}:${document.fonts.status}`;
}

function placeLines(i) {
  const twoScripts = document.body.classList.contains('ly-original');
  for (let j = 0; j < lyLines.length; j++) {
    const d = Math.max(-2, Math.min(2, j - i));
    const r = LY_ROLES[d];
    const el = lyLines[j];
    el.style.setProperty('--y', `${twoScripts && d < 0 ? r.y - 0.33 : r.y}em`); // abre espaço para o original
    el.style.setProperty('--s', r.s);
    el.style.setProperty('--o', r.o);
    el.classList.toggle('cur', d === 0);
  }
}

function measureEdges(span) {
  const box = span.getBoundingClientRect(); // proporção: não depende da escala da linha
  const range = document.createRange();
  const text = span.firstChild;
  const edges = [];
  for (let n = 0; n <= text.length; n++) {
    range.setStart(text, Math.max(0, n - 1));
    range.setEnd(text, Math.max(1, n));
    const r = range.getBoundingClientRect();
    edges.push(((n ? r.right : r.left) - box.left) / box.width);
  }
  return edges;
}

function paintLine(i, { words, original }, t) {
  const spans = [...lyLines[i].querySelectorAll(':scope > span, small > span')]; // a linha e o original pequeno
  lyEdges ||= spans.map(measureEdges);
  const at = paintedUntil(words, t);
  paintSpan(spans[0], lyEdges[0], at);
  if (spans[1]) paintSpan(spans[1], lyEdges[1], originalAt(original.map, at));
}

function paintSpan(span, edges, at) {
  const n = Math.floor(at);
  const from = edges[n];
  const x = at ? from + ((edges[n + 1] ?? from) - from) * (at - n) : 0;
  const clip = `inset(-0.2em ${(100 - x * 100).toFixed(2)}% -0.2em 0)`;
  const paint = span.lastChild;
  if (paint._clip !== clip) { paint._clip = clip; paint.style.clipPath = clip; }
}

function lyricsFrame() {
  requestAnimationFrame(lyricsFrame);
  const box = $('#lyrics');
  const plain = $('#lyrics-plain');
  const cur = state?.player.current;
  const visible = started && playerReady && cur && loadedId === cur.id && K.lyricsOn(state.player) && cur.lyrics && !captionFor(cur);
  if (!visible) { box.classList.add('hidden'); plain.classList.add('hidden'); document.body.classList.remove('ly-visible', 'ly-plain'); return; }

  const t = playerTime() - state.player.lyricsOffset + LYRICS_LEAD;
  const lines = cur.lyrics.synced || [];
  document.body.classList.toggle('ly-visible', lines.length > 0);
  document.body.classList.toggle('ly-plain', !lines.length && Boolean(cur.lyrics.plain));
  if (lines.length) {
    plain.classList.add('hidden');
    box.classList.remove('hidden');
    const sig = `${cur.id}:${cur.lyrics.id}:${lines.length}:${cur.lyrics.timing}:${cur.lyrics.romaji}:${state.player.lyricsStyle.romaji}`;
    if (lyTrackFor !== sig) { buildTrack(cur); lyTrackFor = sig; }
    else if (lyFitKey !== fitKey()) fitLines();
    // Antes da primeira linha, a primeira aparece como "próxima" (atual = -1).
    const i = K.lineAt(lines, t);
    if (i !== lastLine) { lastLine = i; lyEdges = null; placeLines(i); }
    // A linha entra um pouco antes; a pintura segue o canto.
    if (lySynced[i]?.words) paintLine(i, lySynced[i], t - LYRICS_LEAD);
  } else if (cur.lyrics.plain) {
    box.classList.add('hidden');
    plain.classList.remove('hidden');
    const text = $('#lyrics-plain-text');
    const { romaji } = state.player.lyricsStyle;
    const sig = `${cur.id}:${cur.lyrics.id}:${cur.lyrics.romaji}:${romaji}`;
    if (plain.dataset.sig !== sig) { text.textContent = (!romaji && cur.lyrics.plainOriginal) || cur.lyrics.plain; plain.dataset.sig = sig; }
    const dur = player.getDuration() || 1;
    text.scrollTop = (text.scrollHeight - text.clientHeight) * Math.min(1, Math.max(0, t / dur));
  }
}
requestAnimationFrame(lyricsFrame);
