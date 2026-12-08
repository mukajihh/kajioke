/* global io, K, YT */
const { $ } = K;
const socket = io();
const NEXT_SCREEN_MS = 5000;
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
fetch('/api/info').then((r) => r.json()).then(({ urls, qr }) => {
  $('#qr').src = qr; $('#qr-small').src = qr;
  const u = urls[0].replace(/^http:\/\//, '');
  $('#url').textContent = u; $('#url-small').textContent = u;
}).catch(() => {});

// ---------- YouTube IFrame API ----------
const tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(tag);

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1 },
    events: {
      onReady: () => { playerReady = true; sync(); },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.ENDED && primary && loadedId) socket.emit('tv:ended', { itemId: loadedId });
      },
      onError: (e) => {
        if (primary && loadedId) socket.emit('tv:error', { itemId: loadedId, code: e.data });
      },
    },
  });
};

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
socket.on('player:command', ({ action }) => {
  if (!playerReady || !loadedId) return;
  if (action === 'play') player.playVideo();
  if (action === 'pause') player.pauseVideo();
  if (action === 'restart') { player.seekTo(0, true); player.playVideo(); }
});
let toastTimer;
socket.on('toast', ({ message }) => {
  const el = $('#toast');
  el.textContent = message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 6000);
});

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
  show('next');
  let left = Math.round(NEXT_SCREEN_MS / 1000);
  $('#next-count').textContent = left;
  countdownTimer = setInterval(() => { left -= 1; $('#next-count').textContent = Math.max(left, 0); }, 1000);
  transitionTimer = setTimeout(() => {
    clearTimers();
    const now = state.player.current;
    if (!now) return sync();
    loadedId = now.id;
    lastLine = null;
    player.loadVideoById({ videoId: now.video.videoId, startSeconds: 0 });
    show('video');
  }, NEXT_SCREEN_MS);
}

function clearTimers() {
  clearTimeout(transitionTimer); transitionTimer = null;
  clearInterval(countdownTimer); countdownTimer = null;
}

function show(which) {
  $('#idle').classList.toggle('hidden', which !== 'idle');
  $('#next-screen').classList.toggle('hidden', which !== 'next');
}

function renderCorner() {
  const cur = state.player.current;
  $('#corner').classList.toggle('hidden', !cur);
  if (!cur) return;
  $('#now-singer').textContent = `🎤 ${cur.singer}`;
  $('#upnext').innerHTML = state.queue.slice(0, 3)
    .map((i) => `<li><b>${K.esc(i.singer)}</b> · ${K.esc(i.video.title)}</li>`).join('');
}

// ---------- Progresso (só a TV principal informa) ----------
setInterval(() => {
  if (!primary || !playerReady || !loadedId) return;
  const st = player.getPlayerState();
  const status = st === YT.PlayerState.PLAYING ? 'playing' : st === YT.PlayerState.PAUSED ? 'paused' : null;
  socket.emit('tv:progress', { itemId: loadedId, position: player.getCurrentTime() || 0, status });
}, 1000);

// ---------- Letra ----------
let lastLine = null;
function lyricsFrame() {
  requestAnimationFrame(lyricsFrame);
  const box = $('#lyrics');
  const plain = $('#lyrics-plain');
  const cur = state?.player.current;
  const visible = started && playerReady && cur && loadedId === cur.id && state.player.showLyrics && cur.lyrics;
  if (!visible) { box.classList.add('hidden'); plain.classList.add('hidden'); return; }

  const t = (player.getCurrentTime() || 0) - state.player.lyricsOffset + LYRICS_LEAD;
  const lines = cur.lyrics.synced || [];
  if (lines.length) {
    plain.classList.add('hidden');
    box.classList.remove('hidden');
    const i = K.lineAt(lines, t);
    const key = `${cur.id}:${i}`;
    if (key === lastLine) return;
    lastLine = key;
    const text = (k) => (k >= 0 && k < lines.length ? lines[k].text || '♪' : '');
    // Antes da primeira linha, mostra a primeira como "próxima".
    $('#ly-prev').textContent = text(i - 1);
    $('#ly-cur').textContent = i < 0 ? '' : text(i);
    $('#ly-next').textContent = text(i + 1);
  } else if (cur.lyrics.plain) {
    box.classList.add('hidden');
    plain.classList.remove('hidden');
    if (plain.dataset.id !== cur.id) { plain.textContent = cur.lyrics.plain; plain.dataset.id = cur.id; plain.scrollTop = 0; }
    const dur = player.getDuration() || 1;
    plain.scrollTop = (plain.scrollHeight - plain.clientHeight) * Math.min(1, Math.max(0, t / dur));
  }
}
requestAnimationFrame(lyricsFrame);
