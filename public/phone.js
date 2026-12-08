/* global io, K */
const { $, esc } = K;
const socket = io();
let state = null;
const added = new Set(); // vídeos adicionados nesta sessão de busca

// ---------- Nome do cantor ----------
const singerInput = $('#singer');
singerInput.value = localStorage.getItem('singer') || '';
singerInput.addEventListener('change', () => localStorage.setItem('singer', singerInput.value.trim()));

// ---------- Abas ----------
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  $('#tab-search').classList.toggle('hidden', name !== 'search');
  $('#tab-queue').classList.toggle('hidden', name !== 'queue');
}

// ---------- Toast ----------
let toastTimer;
function toast(message, kind = 'info') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3500);
}
socket.on('toast', ({ message, kind }) => toast(message, kind));

// ---------- Busca ----------
const looksLikeLink = (s) => /(youtube\.com|youtu\.be)\//i.test(s) || /^[\w-]{11}$/.test(s);

$('#search-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (!q) return;
  $('#q').blur();
  const msg = $('#search-msg');
  const list = $('#results');
  msg.textContent = 'Buscando…';
  list.innerHTML = '';
  try {
    let results;
    if (looksLikeLink(q)) {
      const r = await getJson(`/api/video?url=${encodeURIComponent(q)}`);
      results = [r.video];
    } else {
      const karaoke = $('#karaoke').checked ? '1' : '0';
      results = (await getJson(`/api/search?q=${encodeURIComponent(q)}&karaoke=${karaoke}`)).results;
    }
    msg.textContent = results.length ? '' : 'Nada encontrado. Tente outro nome.';
    renderResults(results);
  } catch (err) {
    msg.textContent = err.message;
  }
});

async function getJson(url) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Algo deu errado');
  return data;
}

const KIND_TAGS = {
  oficial: '<span class="tag official">Oficial</span>',
  karaoke: '<span class="tag">Karaokê</span>',
};

function renderResults(results) {
  const list = $('#results');
  list.innerHTML = results.map((v, i) => `
    <li>
      <img src="${esc(v.thumbnail)}" alt="" loading="lazy">
      <div class="meta">
        <span class="title">${esc(v.title)}${KIND_TAGS[v.kind] || ''}</span>
        <span class="sub">${esc(v.channel)}${v.durationText ? ` · ${esc(v.durationText)}` : ''}</span>
      </div>
      <button class="add ${added.has(v.videoId) ? 'done' : ''}" data-i="${i}" aria-label="Adicionar à fila">${added.has(v.videoId) ? '✓' : '+'}</button>
    </li>`).join('');
  list.querySelectorAll('.add').forEach((btn) => btn.addEventListener('click', () => addToQueue(results[btn.dataset.i], btn)));
}

function addToQueue(video, btn) {
  let singer = singerInput.value.trim();
  if (!singer) {
    singer = (prompt('Qual o seu nome?') || '').trim();
    if (!singer) return;
    singerInput.value = singer;
    localStorage.setItem('singer', singer);
  }
  const already = state?.queue.some((i) => i.video.videoId === video.videoId);
  if (already && !confirm('Essa música já está na fila. Adicionar de novo?')) return;
  btn.disabled = true;
  socket.emit('queue:add', { video, singer }, (res) => {
    btn.disabled = false;
    if (!res?.ok) return toast(res?.error || 'Não consegui adicionar', 'error');
    added.add(video.videoId);
    btn.classList.add('done');
    btn.textContent = '✓';
    const pos = state ? state.queue.findIndex((i) => i.id === res.item.id) + 1 : 0;
    toast(pos > 0 ? `Adicionada! Você é o ${pos}º da fila.` : 'Adicionada! Já vai tocar.');
  });
}

// ---------- Estado ----------
socket.on('connect', () => socket.emit('hello', { role: 'phone' }));
socket.on('disconnect', () => toast('Conexão perdida, reconectando…', 'error'));
socket.on('state', (s) => { state = s; render(); });

function render() {
  const { queue, player } = state;
  const cur = player.current;
  $('#now').classList.toggle('hidden', !cur);
  if (cur) {
    $('#now-thumb').src = cur.video.thumbnail;
    $('#now-title').textContent = cur.video.title;
    $('#now-singer').textContent = `🎤 ${cur.singer}`;
    $('#btn-play').textContent = player.status === 'paused' ? '▶' : '⏸';
    $('#lyrics-status').textContent = K.lyricsLabel(cur);
    $('#offset').textContent = K.fmtOffset(player.lyricsOffset);
    $('#btn-lyrics-toggle').textContent = player.showLyrics ? 'Ocultar' : 'Mostrar';
    const st = player.lyricsStyle || { size: 1, shadow: false, position: 'bottom' };
    $('#style-size').textContent = `${Math.round(st.size * 100)}%`;
    $('#style-shadow').classList.toggle('on', Boolean(st.shadow));
    $('#style-position').textContent = st.position === 'center' ? 'Centro' : 'Embaixo';
  }
  const panelLabels = { auto: '🔄 Automático', pinned: '📌 Sempre', hidden: '🚫 Oculto' };
  $('#btn-panel').textContent = panelLabels[player.queuePanel] || panelLabels.auto;
  $('#queue-count').textContent = queue.length;
  renderHistory();
  $('#queue-empty').classList.toggle('hidden', queue.length > 0);
  $('#queue').innerHTML = queue.map((item, i) => `
    <li data-id="${esc(item.id)}">
      <span class="pos">${i + 1}</span>
      <img src="${esc(item.video.thumbnail)}" alt="" loading="lazy">
      <div class="meta">
        <span class="title">${esc(item.video.title)}</span>
        <span class="sub">🎤 ${esc(item.singer)} <span class="tag ${item.lyricsStatus === 'found' ? 'found' : ''}">letra: ${K.lyricsLabel(item)}</span></span>
      </div>
      <div class="actions">
        <button data-act="up" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button data-act="lyrics" aria-label="Trocar letra">♪</button>
        <button data-act="remove" aria-label="Remover">✕</button>
      </div>
    </li>`).join('');
}

function timeAgo(ts) {
  const min = Math.round((Date.now() - ts) / 60000);
  if (!ts) return '';
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  return `há ${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

function renderHistory() {
  const hist = state.history || [];
  $('#history-section').classList.toggle('hidden', !hist.length);
  $('#history').innerHTML = hist.slice(0, 30).map((h) => `
    <li data-id="${esc(h.id)}">
      <img src="${esc(h.video.thumbnail)}" alt="" loading="lazy">
      <div class="meta">
        <span class="title">${esc(h.video.title)}</span>
        <span class="sub">🎤 ${esc(h.singer)} · ${timeAgo(h.playedAt)}</span>
      </div>
      <button class="again" aria-label="Cantar de novo">↻ De novo</button>
    </li>`).join('');
}

$('#history').addEventListener('click', (e) => {
  const btn = e.target.closest('.again');
  if (!btn) return;
  const historyId = btn.closest('li').dataset.id;
  const singer = singerInput.value.trim();
  btn.disabled = true;
  socket.emit('queue:readd', { historyId, singer }, (res) => {
    btn.disabled = false;
    if (!res?.ok) return toast(res?.error || 'Não consegui readicionar', 'error');
    const pos = state ? state.queue.findIndex((i) => i.id === res.item.id) + 1 : 0;
    toast(pos > 0 ? `De volta à fila! Posição ${pos}.` : 'De volta! Já vai tocar.');
  });
});

$('#queue').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('li').dataset.id;
  const idx = state.queue.findIndex((i) => i.id === id);
  if (btn.dataset.act === 'up') socket.emit('queue:move', { id, to: idx - 1 });
  if (btn.dataset.act === 'remove') {
    const item = state.queue[idx];
    if (confirm(`Remover "${item.video.title}" (${item.singer}) da fila?`)) socket.emit('queue:remove', { id });
  }
  if (btn.dataset.act === 'lyrics') openLyricsPicker(state.queue[idx]);
});

// ---------- Controles ----------
$('#btn-play').addEventListener('click', () => socket.emit(state.player.status === 'paused' ? 'player:play' : 'player:pause'));
$('#btn-skip').addEventListener('click', () => { if (confirm('Pular a música atual?')) socket.emit('player:skip'); });
$('#btn-restart').addEventListener('click', () => socket.emit('player:restart'));
document.querySelectorAll('[data-offset]').forEach((b) => b.addEventListener('click', () => socket.emit('lyrics:offset', { delta: Number(b.dataset.offset) })));
$('#btn-lyrics-toggle').addEventListener('click', () => socket.emit('lyrics:toggle'));
$('#btn-lyrics-change').addEventListener('click', () => openLyricsPicker(state.player.current));

// ---------- Trocar letra ----------
let pickerItem = null;
function openLyricsPicker(item) {
  if (!item) return;
  pickerItem = item;
  $('#lq').value = item.lyrics ? `${item.lyrics.artist} ${item.lyrics.track}` : item.video.title.replace(/[([].*?[)\]]/g, '').replace(/karaok[eê]/gi, '').trim();
  $('#lyrics-results').innerHTML = '';
  $('#lyrics-dialog').showModal();
  searchLyricsCandidates();
}
$('#lyrics-form').addEventListener('submit', (e) => { e.preventDefault(); searchLyricsCandidates(); });
async function searchLyricsCandidates() {
  const list = $('#lyrics-results');
  list.innerHTML = '<li class="msg">Buscando…</li>';
  try {
    const { results } = await getJson(`/api/lyrics/search?q=${encodeURIComponent($('#lq').value)}`);
    if (!results.length) { list.innerHTML = '<li class="msg">Nenhuma letra encontrada.</li>'; return; }
    list.innerHTML = results.map((r) => `
      <li>
        <div class="meta">
          <span class="title">${esc(r.track)}</span>
          <span class="sub">${esc(r.artist)}${r.album ? ` · ${esc(r.album)}` : ''} · ${Math.floor(r.duration / 60)}:${String(Math.round(r.duration % 60)).padStart(2, '0')}
            <span class="tag ${r.synced ? 'found' : ''}">${r.synced ? 'sincronizada' : 'sem tempo'}</span></span>
        </div>
        <button class="add" data-id="${r.id}" aria-label="Usar esta letra">✓</button>
      </li>`).join('');
    list.querySelectorAll('.add').forEach((b) => b.addEventListener('click', () => setLyrics(Number(b.dataset.id))));
  } catch (err) {
    list.innerHTML = `<li class="msg">${esc(err.message)}</li>`;
  }
}
function setLyrics(lyricsId) {
  socket.emit('lyrics:set', { itemId: pickerItem.id, lyricsId }, (res) => {
    if (!res?.ok) return toast(res?.error || 'Não consegui trocar a letra', 'error');
    toast(lyricsId == null ? 'Letra removida' : 'Letra trocada!');
    $('#lyrics-dialog').close();
  });
}
$('#btn-lyrics-none').addEventListener('click', () => setLyrics(null));

$('#btn-panel').addEventListener('click', () => socket.emit('queuePanel:cycle'));

// Aparência da letra na TV (spec 005)
const STYLE_CHANGES = { 'size-down': { size: -0.1 }, 'size-up': { size: 0.1 }, shadow: { shadow: 'toggle' }, position: { position: 'toggle' } };
document.querySelectorAll('.style-controls [data-style]').forEach((b) => b.addEventListener('click', () => socket.emit('lyrics:style', STYLE_CHANGES[b.dataset.style])));
