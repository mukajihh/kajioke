/* global io, K, YT */
const { $ } = K;
const socket = io();
const NEXT_SCREEN_MS = 3000; // manter igual a TRANSITION em src/queue-eta.js
const LYRICS_LEAD = 0.15; // mostra a linha um pouquinho antes para dar tempo de ler

let state = null;
let primary = false;
let started = false;
let player = null;
let playerReady = false;
let loadedId = null;     // id do item da fila carregado no player
let transitionTimer = null;
let countdownTimer = null;

// ---------- Endereço e QR ----------
let addressName = '';
function loadInfo() {
  fetch('/api/info').then((r) => r.json()).then(({ urls, qr, warnings = [], friendlyUrl, name, nameError, canRename }) => {
    $('#qr').src = qr; $('#qr-small').src = qr; $('#qr-sheet').src = qr;
    const bare = (url) => url.replace(/^http:\/\//, '');
    const u = bare(friendlyUrl || urls[0]);
    $('#url').textContent = u; $('#url-small').textContent = u; $('#url-sheet').textContent = u;
    // Nome escolhido (spec 010), com o IP embaixo para celulares que não entendem ".local".
    addressName = name;
    $('#btn-rename').classList.toggle('hidden', !canRename);
    $('#url-alt').textContent = friendlyUrl ? `Não abriu? Use o QR code ou ${bare(urls[0])}` : nameError ? `⚠️ ${nameError}` : '';
    $('#url-alt').classList.toggle('hidden', !friendlyUrl && !nameError);
    // Aviso de rede (spec 003): ex. Wi-Fi como Pública no Windows.
    $('#net-warning').textContent = warnings.length ? `⚠️ Celular não conecta? ${warnings[0]}` : '';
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
  $('#rename-input').value = addressName;
  $('#rename-input').select();
}
function renameMessage(text) {
  $('#rename-msg').textContent = text;
  $('#rename-msg').classList.toggle('hidden', !text);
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
    if (err || !r.ok) return renameMessage(`⚠️ ${err ? 'O karaokê não respondeu. Tente de novo.' : r.error}`);
    showRename(false);
    loadInfo();
  });
});

// ---------- YouTube IFrame API ----------
const tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(tag);

// Desliga legendas automáticas do YouTube: a letra do karaokê já aparece por cima.
function hideCaptions() {
  if (!player) return;
  try {
    player.setOption?.('captions', 'track', {});
    player.setOption?.('cc', 'track', {});
    player.unloadModule?.('captions');
    player.unloadModule?.('cc');
  } catch { /* nem todo vídeo tem o módulo de legendas */ }
}

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, cc_load_policy: 0, cc_lang_pref: 'none', hl: 'pt-BR' },
    events: {
      onReady: () => { playerReady = true; sync(); },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING) hideCaptions();
        if (e.data === YT.PlayerState.ENDED && primary && loadedId) socket.emit('tv:ended', { itemId: loadedId });
      },
      onError: (e) => {
        if (primary && loadedId) socket.emit('tv:error', { itemId: loadedId, code: e.data });
      },
    },
  });
};

// ---------- Tela cheia ----------
const FS_ENTER = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5';
const FS_EXIT = 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function updateFsButton() {
  const on = Boolean(document.fullscreenElement);
  $('#fs-icon').setAttribute('d', on ? FS_EXIT : FS_ENTER);
  $('#btn-fullscreen').setAttribute('aria-label', on ? 'Sair da tela cheia' : 'Entrar em tela cheia');
  $('#btn-fullscreen').title = on ? 'Sair da tela cheia (Esc)' : 'Tela cheia (F11)';
}
$('#btn-fullscreen').addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFsButton);

$('#btn-start').addEventListener('click', () => {
  started = true;
  $('#start').classList.add('hidden');
  document.documentElement.requestFullscreen?.().catch(() => {});
  sync();
});

// ---------- Socket ----------
socket.on('connect', () => socket.emit('hello', { role: 'tv' }));
socket.on('state', (s) => {
  state = s;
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
socket.on('toast', ({ message }) => {
  const el = $('#toast');
  el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 6000);
});

// ---------- Ponto da música (spec 011) ----------
// Logo depois do seekTo, o player ainda devolve o tempo antigo: até ele chegar, vale o ponto pedido.
const SEEK_SETTLE_MS = 4000;
let pendingSeek = null; // { to, until }
function seekPlayer(to) {
  pendingSeek = { to, until: Date.now() + SEEK_SETTLE_MS };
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
}

function startTransition(item) {
  clearTimers();
  if (loadedId) player.stopVideo();
  loadedId = null;
  $('#next-title').textContent = item.video.title;
  $('#next-singer').textContent = item.singer;
  $('#next-stems').classList.add('hidden');
  $('#next-count').classList.remove('hidden');
  const waitFrom = Date.now();
  show('next');
  updateSheetVisibility();
  let left = Math.round(NEXT_SCREEN_MS / 1000);
  $('#next-count').textContent = left;
  countdownTimer = setInterval(() => { left -= 1; $('#next-count').textContent = Math.max(left, 0); }, 1000);
  transitionTimer = setTimeout(function tryStart() {
    clearTimers();
    const now = state.player.current;
    if (!now) return sync();
    // Voz e banda ainda separando: espera aqui, com o andamento (spec 007, RF-010).
    if (now.id === item.id && K.waitingStems(state, now) && Date.now() - waitFrom < STEMS_MAX_WAIT_MS) {
      showStemsWait(now);
      transitionTimer = setTimeout(tryStart, 500);
      return;
    }
    $('#next-stems').classList.add('hidden');
    loadedId = now.id;
    pendingSeek = null;
    lastLine = null;
    player.loadVideoById({ videoId: now.video.videoId, startSeconds: 0 });
    hideCaptions();
    setTimeout(hideCaptions, 1500);
    show('video');
    bumpSheet(AUTO_ON_START_MS);
  }, NEXT_SCREEN_MS);
}

const STEMS_MAX_WAIT_MS = 4 * 60 * 1000; // depois disso toca com o áudio original
function showStemsWait(item) {
  const st = state.stems.items?.[item.video.videoId];
  const info = K.stemInfo(state, item.video.videoId);
  $('#next-count').classList.add('hidden');
  $('#next-stems').classList.remove('hidden');
  $('#next-stems-text').textContent = `${info.icon} Preparando voz e banda: ${info.label}`;
  // download ≈ 15% do tempo, separação ≈ 85%
  const p = st?.status === 'separating' ? 15 + 0.85 * (st.progress || 0) : st?.status === 'downloading' ? 0.15 * (st.progress || 0) : 0;
  $('#next-stems-bar').style.width = `${Math.round(p)}%`;
}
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
}

// ---------- Aparência da letra (spec 005) ----------
function applyLyricsStyle() {
  const st = state?.player.lyricsStyle || { size: 1, shadow: false, position: 'bottom' };
  document.documentElement.style.setProperty('--ly-scale', st.size);
  document.body.classList.toggle('ly-center', st.position === 'center');
  document.body.classList.toggle('ly-shadow', Boolean(st.shadow));
  $('#tc-size').textContent = `${Math.round(st.size * 100)}%`;
  $('#tc-shadow').classList.toggle('on', Boolean(st.shadow));
  $('#tc-position').textContent = st.position === 'center' ? 'Centro' : 'Embaixo';
  const panelLabels = { auto: 'Fila: auto', pinned: 'Fila: sempre', hidden: 'Fila: oculta' };
  $('#tc-panel').textContent = panelLabels[state?.player.queuePanel] || 'Fila: auto';
}
const STYLE_ACTIONS = {
  'size-down': () => socket.emit('lyrics:style', { size: -0.1 }),
  'size-up': () => socket.emit('lyrics:style', { size: 0.1 }),
  shadow: () => socket.emit('lyrics:style', { shadow: 'toggle' }),
  position: () => socket.emit('lyrics:style', { position: 'toggle' }),
  panel: () => socket.emit('queuePanel:cycle'),
};
document.querySelectorAll('#tv-controls [data-style]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  STYLE_ACTIONS[b.dataset.style]();
}));

// ---------- Voz e banda (spec 007) ----------
// Com as faixas prontas, o vídeo toca mudo e o som vem de dois <audio> presos ao tempo do player.
const stemEls = { vocals: $('#stem-vocals'), band: $('#stem-band') };
const STEM_FILES = { vocals: 'vocals', band: 'instrumental' };
const SEEK_IF_OFF = 0.25;  // s: acima disso, pula direto para o tempo do vídeo
const NUDGE_IF_OFF = 0.04; // s: acima disso, acelera/freia um pouco até alinhar
let stemsFor = null;       // videoId carregado nos <audio>
let stemsMuted = false;
let stemsLoaded = false;   // as faixas atuais já tocaram ou podem tocar
let stemsAhead = 0;         // s: quanto as faixas tocam adiantadas para compensar o atraso da mudança de tom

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
  if (!vid || els.some((el) => el.error)) stemsLoaded = false;
  else if (els.every((el) => el.readyState >= 2)) stemsLoaded = true;
  const loaded = stemsLoaded;
  // Só tira o som do YouTube quando as faixas já podem tocar (sem buraco de silêncio).
  setYoutubeMuted(loaded);
  if (!loaded) return;

  const mix = state.player.mix || { vocals: 0, band: 1 };
  stemEls.vocals.volume = mix.vocals;
  stemEls.band.volume = mix.band;
  // Anúncio ou outro vídeo no player: as faixas esperam.
  const sameVideo = (player.getVideoData?.().video_id || vid) === vid;
  const playing = sameVideo && player.getPlayerState() === YT.PlayerState.PLAYING;
  const ahead = applyTone(state.player.current.tone || 0);
  const realign = ahead !== stemsAhead; // entrou ou saiu da mudança de tom: alinha de uma vez
  stemsAhead = ahead;
  const t = playerTime() + ahead;
  for (const el of Object.values(stemEls)) {
    if (t >= el.duration) { // fim da faixa: play() aqui voltaria ao começo
      if (!el.paused) el.pause();
      continue;
    }
    if (el.seeking) continue; // outra busca agora só atrasaria a que está em andamento
    const off = el.currentTime - t;
    if (!playing) {
      if (!el.paused) el.pause();
      if (Math.abs(off) > NUDGE_IF_OFF) el.currentTime = t;
      continue;
    }
    // Ao voltar a tocar, alinha antes do play; depois, corrige desvios grandes com seek e pequenos com a velocidade.
    if (el.paused || realign || Math.abs(off) > SEEK_IF_OFF) { el.currentTime = t; el.playbackRate = 1; }
    else el.playbackRate = Math.abs(off) > NUDGE_IF_OFF ? (off > 0 ? 0.96 : 1.04) : 1;
    if (el.paused) el.play().catch(() => {});
  }
}
setInterval(stemsTick, 200);

// ---------- Tom (spec 009) ----------
// No tom original o som sai direto dos <audio>. Na primeira mudança, eles passam pelo Web Audio,
// com dois caminhos por faixa: direto (tom 0) e pelo processador de tom (≠ 0).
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
      const direct = ctx.createGain();
      const shifted = ctx.createGain();
      shifted.gain.value = 0;
      source.connect(direct).connect(ctx.destination);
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
  return tone ? latency : 0;
}

document.querySelectorAll('#tv-controls [data-tone]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = state?.player.current;
  const step = Number(b.dataset.tone);
  if (cur) socket.emit('tone:set', step ? { id: cur.id, step } : { id: cur.id, tone: 0 });
}));

function renderSound() {
  const cur = state?.player.current;
  const info = cur?.separate ? K.stemInfo(state, cur.video.videoId) : { ready: false, label: '' };
  const mix = state?.player.mix || { vocals: 0, band: 1 };
  $('#tc-sound').classList.toggle('hidden', !state?.stems?.enabled);
  $('#tc-sound-on').classList.toggle('hidden', !info.ready);
  $('#tc-sound-off').classList.toggle('hidden', info.ready);
  $('#tc-sound-off').textContent = cur?.separate ? `Áudio original (${info.label})` : 'Áudio original';
  $('#tc-vocals').textContent = K.pct(mix.vocals);
  $('#tc-band').textContent = K.pct(mix.band);
  $('#tc-guide').classList.toggle('on', mix.vocals > 0);
  $('#tc-tone').textContent = K.fmtTone(cur?.tone);
  $('#tc-tone').classList.toggle('on', Boolean(cur?.tone));
}
function changeMix(kind, step) {
  const mix = state?.player.mix || { vocals: 0, band: 1 };
  if (kind === 'guide') return socket.emit('mix:set', { guide: true });
  socket.emit('mix:set', { [kind]: Math.round((mix[kind] + step) * 10) / 10 });
}
document.querySelectorAll('#tv-controls [data-mix]').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  changeMix(b.dataset.mix, Number(b.dataset.step || 0));
}));

// Barra de controle e cursor aparecem ao mexer o mouse e somem após 3 s.
let mouseTimer;
document.addEventListener('mousemove', () => {
  if (!started) return;
  document.body.classList.add('mouse-active');
  clearTimeout(mouseTimer);
  mouseTimer = setTimeout(() => document.body.classList.remove('mouse-active'), 3000);
});

function renderCorner() {
  applyLyricsStyle();
  renderSound();
  const cur = state.player.current;
  $('#corner').classList.toggle('hidden', !cur);
  if (cur) $("#now-singer").textContent = `Agora: 🎤 ${cur.singer}`;
  const next = state.queue[0];
  $('#corner-next').classList.toggle('empty', !next);
  $('#corner-next-singer').textContent = next ? `🎤 ${next.singer}` : 'Fila vazia';
  $('#corner-next-title').textContent = next ? next.video.title : 'Adicione pelo celular';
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
  document.body.classList.add('playbar-open');
  clearTimeout(playbarTimer);
  playbarTimer = setTimeout(() => document.body.classList.remove('playbar-open'), PLAYBAR_MS);
}
function renderPlaybar() {
  const on = Boolean(started && playerReady && loadedId && loadedId === state?.player.current?.id);
  document.body.classList.toggle('has-video', on);
  const duration = on ? player.getDuration?.() || 0 : 0;
  seekBar.update({ id: on ? loadedId : null, position: on ? playerTime() : 0, duration, enabled: duration > 0 });
  $('#pb-play').textContent = state?.player.status === 'paused' ? '▶' : '⏸';
}
setInterval(renderPlaybar, 250);

// Pular pede um segundo clique: aqui não há o aviso de confirmação do celular.
let skipTimer;
function armSkip(on) {
  clearTimeout(skipTimer);
  $('#pb-skip').classList.toggle('confirm', on);
  $('#pb-skip').textContent = on ? 'Pular?' : '⏭';
  if (on) skipTimer = setTimeout(() => armSkip(false), PLAYBAR_MS);
}
$('#pb-skip').addEventListener('click', () => {
  const armed = $('#pb-skip').classList.contains('confirm');
  armSkip(!armed);
  if (armed && loadedId) socket.emit('player:skip');
});
$('#pb-play').addEventListener('click', togglePlay);
$('#pb-restart').addEventListener('click', restart);
document.querySelectorAll('#playbar [data-seek]').forEach((b) => b.addEventListener('click', () => seekTo({ delta: Number(b.dataset.seek) })));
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
  const { queue, player } = state;
  const cur = player.current;
  // Detecta mudanças na fila para o modo automático e o destaque de itens novos.
  const ids = queue.map((i) => i.id);
  if (lastQueueIds) {
    const known = new Set(lastQueueIds);
    freshIds = new Set(ids.filter((id) => !known.has(id)));
    if (ids.join() !== lastQueueIds.join()) bumpSheet(AUTO_ON_CHANGE_MS);
  }
  lastQueueIds = ids;

  if (cur) {
    $('#sheet-now-thumb').src = cur.video.thumbnail;
    $('#sheet-now-title').textContent = cur.video.title;
    $('#sheet-now-singer').textContent = cur.singer;
  }
  $('#sheet-count').textContent = queue.length ? `${queue.length} na fila` : '';
  $('#sheet-empty').classList.toggle('hidden', queue.length > 0);
  $('#sheet-list').innerHTML = queue.slice(0, SHEET_MAX_ITEMS).map((i, n) => `
    <li class="${n === 0 ? 'first' : ''} ${freshIds.has(i.id) ? 'fresh' : ''}" data-id="${K.esc(i.id)}">
      <span class="pos">${n + 1}</span>
      <img src="${K.esc(i.video.thumbnail)}" alt="">
      <div class="meta">
        <span class="who">${K.esc(i.singer)}</span>
        <span class="title">${K.esc(i.video.title)}</span>
        <span class="eta"><span data-eta="${n}"></span>${stemTag(i)}</span>
      </div>
    </li>`).join('');
  const more = queue.length - SHEET_MAX_ITEMS;
  $('#sheet-more').textContent = more > 0 ? `+${more} música${more > 1 ? 's' : ''}` : '';
  updateEtas();
  renderHistory();
  updateSheetVisibility();
}

function stemTag(item) {
  if (!item.separate) return '';
  const info = K.stemInfo(state, item.video.videoId);
  return info.icon ? ` <span class="stem-tag" title="${K.esc(info.label)}">${info.icon}</span>` : '';
}

function currentPosition() {
  return playerReady && loadedId && loadedId === state?.player.current?.id ? playerTime() : state?.player.position || 0;
}

function updateEtas() {
  if (!state || !window.QueueEta) return;
  const etas = window.QueueEta.etaList(state, currentPosition());
  document.querySelectorAll('#sheet-list [data-eta]').forEach((el) => {
    el.textContent = window.QueueEta.formatEta(etas[Number(el.dataset.eta)] || 0);
  });
}
window.addEventListener('queue-eta-ready', updateEtas);

function updateSheetVisibility() {
  const mode = state?.player.queuePanel || 'auto';
  const hasSomething = Boolean(state?.player.current) && started;
  // Tela de espera (QR grande): o painel mostra o histórico, se houver e o modo não for "oculto".
  const idleHistory = started && !state?.player.current && !transitionTimer && mode !== 'hidden' && (state?.history.length || 0) > 0;
  const open = idleHistory || (hasSomething && (mode === 'pinned' || (mode === 'auto' && (Date.now() < sheetAutoUntil || Boolean(transitionTimer)))));
  document.body.classList.toggle('sheet-history', idleHistory);
  document.body.classList.toggle('sheet-open', open);
}

const HIST_MAX_ITEMS = 8;
function timeAgo(ts) {
  const min = Math.round((Date.now() - ts) / 60000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  return `há ${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}
function renderHistory() {
  const hist = state.history || [];
  $('#hist-count').textContent = hist.length ? `${hist.length} música${hist.length > 1 ? 's' : ''}` : '';
  $('#hist-list').innerHTML = hist.slice(0, HIST_MAX_ITEMS).map((i) => `
    <li>
      <img src="${K.esc(i.video.thumbnail)}" alt="">
      <div class="meta">
        <span class="who">${K.esc(i.singer)}</span>
        <span class="title">${K.esc(i.video.title)}</span>
        <span class="eta" data-played="${Number(i.playedAt) || 0}">${i.playedAt ? timeAgo(i.playedAt) : ''}</span>
      </div>
      <button class="again" data-id="${K.esc(i.id)}" title="Cantar de novo" aria-label="Cantar de novo">↻</button>
    </li>`).join('');
}
$('#hist-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.again');
  if (btn) socket.emit('queue:readd', { historyId: btn.dataset.id });
});

setInterval(() => {
  if (!state) return;
  updateEtas();
  document.querySelectorAll('#hist-list [data-played]').forEach((el) => { const t = Number(el.dataset.played); if (t) el.textContent = timeAgo(t); });
  updateSheetVisibility();
  const cur = state.player.current;
  const d = cur?.video.duration || (playerReady && loadedId ? player.getDuration() : 0);
  $('#sheet-progress').style.width = d ? `${Math.min(100, (currentPosition() / d) * 100)}%` : '0';
}, 1000);

// Tecla F alterna o modo do painel (automático → sempre → oculto).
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

// ---------- Fim do vídeo ----------
// O YouTube não deixa desligar os cards de sugestão do fim do vídeo (nem as "telas finais" do
// canal, que aparecem nos últimos ~20 s). Então cobrimos o vídeo com o fundo da TV nesse trecho;
// o áudio continua e a letra fica por cima.
const END_COVER_S = 20;
setInterval(() => {
  let ending = false;
  if (playerReady && loadedId && player.getPlayerState) {
    const st = player.getPlayerState();
    const dur = player.getDuration?.() || 0;
    const left = dur - (player.getCurrentTime?.() || 0);
    ending = st === YT.PlayerState.ENDED || (dur > 0 && left <= Math.min(END_COVER_S, dur / 4));
  }
  document.body.classList.toggle('video-ending', ending);
}, 250);

// ---------- Progresso (só a TV principal informa) ----------
setInterval(() => {
  if (!primary || !playerReady || !loadedId) return;
  const st = player.getPlayerState();
  const status = st === YT.PlayerState.PLAYING ? 'playing' : st === YT.PlayerState.PAUSED ? 'paused' : null;
  socket.emit('tv:progress', { itemId: loadedId, position: playerTime(), duration: player.getDuration() || 0, status });
}, 1000);

// ---------- Letra ----------
// Posição de cada linha relativa à atual (d = índice - atual), em "em" do tamanho da linha atual.
// prev ≈ 2,5/6,5 do tamanho, next ≈ 4,4/6,5 (spec 005 RF-007).
const LY_ROLES = {
  '-2': { y: -1.75, s: 0.3, o: 0 },
  '-1': { y: -1.05, s: 0.385, o: 0.4 },
  '0': { y: 0, s: 1, o: 1 },
  '1': { y: 1.12, s: 0.68, o: 0.85 },
  '2': { y: 2.0, s: 0.5, o: 0 },
};
let lyTrackFor = null;   // id do item cuja letra está montada no trilho
let lyLines = [];        // elementos .ly-line
let lastLine = null;

function buildTrack(item) {
  const track = $('#ly-track');
  track.innerHTML = '';
  lyLines = (item.lyrics.synced || []).map((l) => {
    const div = document.createElement('div');
    div.className = 'ly-line';
    const span = document.createElement('span');
    span.textContent = l.text || '♪';
    div.appendChild(span);
    track.appendChild(div);
    return div;
  });
  lyTrackFor = item.id;
  lastLine = null;
  fitLines();
}

// Linhas longas encolhem para caber na largura (sem quebrar em duas).
let lyFitKey = null;
function fitLines() {
  lyFitKey = fitKey();
  const width = $('#ly-track').clientWidth || window.innerWidth;
  for (const el of lyLines) {
    const w = el.firstChild.offsetWidth * 1.03;
    el.style.setProperty('--fit', w > width ? (width / w).toFixed(3) : 1);
  }
}
// Tamanho, sombra (padding) e largura da tela mudam a largura das linhas.
function fitKey() {
  return `${state?.player.lyricsStyle?.size}:${document.body.classList.contains('ly-shadow')}:${window.innerWidth}`;
}

function placeLines(i) {
  for (let j = 0; j < lyLines.length; j++) {
    const d = Math.max(-2, Math.min(2, j - i));
    const r = LY_ROLES[d];
    const el = lyLines[j];
    el.style.setProperty('--y', `${r.y}em`);
    el.style.setProperty('--s', r.s);
    el.style.setProperty('--o', r.o);
    el.classList.toggle('cur', d === 0);
  }
}

function lyricsFrame() {
  requestAnimationFrame(lyricsFrame);
  const box = $('#lyrics');
  const plain = $('#lyrics-plain');
  const cur = state?.player.current;
  const visible = started && playerReady && cur && loadedId === cur.id && state.player.showLyrics && cur.lyrics;
  if (!visible) { box.classList.add('hidden'); plain.classList.add('hidden'); document.body.classList.remove('ly-visible'); return; }

  const t = playerTime() - state.player.lyricsOffset + LYRICS_LEAD;
  const lines = cur.lyrics.synced || [];
  document.body.classList.toggle('ly-visible', lines.length > 0);
  if (lines.length) {
    plain.classList.add('hidden');
    box.classList.remove('hidden');
    const sig = `${cur.id}:${cur.lyrics.id}:${lines.length}`;
    if (lyTrackFor !== sig) { buildTrack(cur); lyTrackFor = sig; }
    else if (lyFitKey !== fitKey()) fitLines();
    // Antes da primeira linha, a primeira aparece como "próxima" (atual = -1).
    const i = K.lineAt(lines, t);
    if (i === lastLine) return;
    lastLine = i;
    placeLines(i);
  } else if (cur.lyrics.plain) {
    box.classList.add('hidden');
    plain.classList.remove('hidden');
    if (plain.dataset.id !== cur.id) { plain.textContent = cur.lyrics.plain; plain.dataset.id = cur.id; plain.scrollTop = 0; }
    const dur = player.getDuration() || 1;
    plain.scrollTop = (plain.scrollHeight - plain.clientHeight) * Math.min(1, Math.max(0, t / dur));
  }
}
requestAnimationFrame(lyricsFrame);
