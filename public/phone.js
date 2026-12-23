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

// ---------- Modal de confirmação (substitui prompt/confirm nativos) ----------
/**
 * @param {{title: string, text?: string, ok?: string, cancel?: string, danger?: boolean,
 *          input?: {value?: string, placeholder?: string}}} o
 * @returns {Promise<boolean|string|null>} true/false para confirmação; texto ou null para entrada
 */
function ask(o) {
  const dlg = $('#ask');
  const input = $('#ask-input');
  $('#ask-title').textContent = o.title;
  $('#ask-text').textContent = o.text || '';
  $('#ask-ok').textContent = o.ok || 'OK';
  $('#ask-ok').classList.toggle('danger', Boolean(o.danger));
  $('#ask-cancel').textContent = o.cancel || 'Cancelar';
  input.classList.toggle('hidden', !o.input);
  input.value = o.input?.value || '';
  input.placeholder = o.input?.placeholder || '';
  return new Promise((resolve) => {
    const finish = (val) => {
      dlg.removeEventListener('close', onClose);
      $('#ask-form').removeEventListener('submit', onSubmit);
      $('#ask-cancel').removeEventListener('click', onCancel);
      if (dlg.open) dlg.close();
      resolve(val);
    };
    const onSubmit = (e) => {
      e.preventDefault();
      if (o.input) {
        const v = input.value.trim();
        if (!v) { input.focus(); return; }
        finish(v);
      } else finish(true);
    };
    const onCancel = () => finish(o.input ? null : false);
    const onClose = () => finish(o.input ? null : false); // Esc ou voltar
    $('#ask-form').addEventListener('submit', onSubmit);
    $('#ask-cancel').addEventListener('click', onCancel);
    dlg.addEventListener('close', onClose);
    dlg.showModal();
    if (o.input) setTimeout(() => input.focus(), 50);
    else $('#ask-ok').focus();
  });
}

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
      ${state?.stems?.enabled ? `
      <div class="add-pair">
        <button class="add add-mode" data-i="${i}" data-sep="0" aria-label="Adicionar com áudio original">+ Original</button>
        <button class="add add-mode sep" data-i="${i}" data-sep="1" aria-label="Adicionar com voz e banda separadas">+ 🎚 Separado</button>
      </div>` : `
      <button class="add ${added.has(v.videoId) ? 'done' : ''}" data-i="${i}" aria-label="Adicionar à fila">${added.has(v.videoId) ? '✓' : '+'}</button>`}
    </li>`).join('');
  list.querySelectorAll('.add').forEach((btn) => btn.addEventListener('click', () => addToQueue(results[btn.dataset.i], btn, btn.dataset.sep === '1')));
}

/** Nome de quem está cantando: usa o salvo no aparelho ou pede no modal (e salva). */
async function ensureSinger() {
  let singer = singerInput.value.trim();
  if (singer) return singer;
  singer = (await ask({ title: 'Qual o seu nome?', text: 'Ele aparece na TV quando for a sua vez.', ok: 'Continuar', input: { placeholder: 'Como te chamam?' } })) || '';
  if (!singer) return null;
  singerInput.value = singer;
  localStorage.setItem('singer', singer);
  return singer;
}

async function addToQueue(video, btn, separate = false) {
  const singer = await ensureSinger();
  if (!singer) return;
  const already = state?.queue.some((i) => i.video.videoId === video.videoId);
  if (already && !(await ask({ title: 'Essa música já está na fila', text: 'Quer adicionar de novo mesmo assim?', ok: 'Adicionar' }))) return;
  btn.disabled = true;
  socket.emit('queue:add', { video, singer, separate }, (res) => {
    btn.disabled = false;
    if (!res?.ok) return toast(res?.error || 'Não consegui adicionar', 'error');
    added.add(video.videoId);
    btn.classList.add('done');
    btn.textContent = btn.classList.contains('add-mode') ? `✓ ${separate ? 'Separado' : 'Original'}` : '✓';
    const pos = state ? state.queue.findIndex((i) => i.id === res.item.id) + 1 : 0;
    const how = res.item.separate ? ' Separando voz e banda…' : '';
    toast((pos > 0 ? `Adicionada! Você é o ${pos}º da fila.` : 'Adicionada! Já vai tocar.') + how);
  });
}

// ---------- Estado ----------
socket.on('connect', () => socket.emit('hello', { role: 'phone' }));
socket.on('disconnect', () => toast('Conexão perdida, reconectando…', 'error'));
socket.on('state', (s) => { state = s; render(); });

// ---------- Ponto da música (spec 011) ----------
function seek(change) {
  const cur = state?.player.current;
  if (!cur) return;
  socket.emit('player:seek', { id: cur.id, ...change }, (res) => {
    if (!res?.ok) toast(res?.error || 'Não deu para mudar o ponto da música', 'error');
  });
}
const seekBar = K.seekBar({ input: $('#seek'), now: $('#time-now'), total: $('#time-total'), onSeek: (_id, to) => seek({ to }) });
function renderTimeline() {
  const { current, position, duration } = state.player;
  // Sem duração informada, a TV ainda não está tocando: mostra a do catálogo, desligada.
  const enabled = Boolean(current && duration);
  seekBar.update({ id: current?.id || null, position: enabled ? position : 0, duration: duration || current?.video.duration || 0, enabled });
  document.querySelectorAll('[data-seek]').forEach((b) => { b.disabled = !enabled; });
}
socket.on('player:position', ({ itemId, position, duration }) => {
  if (!state || state.player.current?.id !== itemId) return;
  Object.assign(state.player, { position, duration });
  renderTimeline();
});
document.querySelectorAll('[data-seek]').forEach((b) => b.addEventListener('click', () => seek({ delta: Number(b.dataset.seek) })));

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
    renderSound(cur);
  }
  renderTimeline();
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
        <span class="sub">🎤 ${esc(item.singer)} <span class="tag ${item.lyricsStatus === 'found' ? 'found' : ''}">letra: ${K.lyricsLabel(item)}</span>${stemTag(item)}</span>
      </div>
      <div class="actions">
        <button data-act="up" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button data-act="lyrics" aria-label="Trocar letra">♪</button>
        ${state.stems?.enabled ? `<button data-act="audio" aria-label="${item.separate ? 'Trocar para áudio original' : 'Trocar para voz e banda separadas'}" title="${item.separate ? 'Separado: toque para áudio original' : 'Original: toque para separar voz'}">${item.separate ? '🎚' : '🔊'}</button>` : ''}
        <button data-act="remove" aria-label="Remover">✕</button>
      </div>
    </li>`).join('');
}

// ---------- Voz e banda (spec 007) ----------
function stemTag(item) {
  if (!state.stems?.enabled) return '';
  if (!item.separate) return '<span class="tag">🔊 original</span>';
  const info = K.stemInfo(state, item.video.videoId);
  return `<span class="tag ${info.ready ? 'stem' : ''}" title="${esc(info.label)}">${info.icon} ${info.ready ? 'separado' : esc(info.label)}</span>`;
}
function setAudio(item, separate) {
  if (!item) return;
  socket.emit('queue:audio', { id: item.id, separate }, (res) => {
    if (!res?.ok) return toast(res?.error || 'Não deu para trocar', 'error');
    toast(separate ? 'Vai tocar com voz e banda separadas' : 'Vai tocar com o áudio original');
  });
}
function renderSound(cur) {
  const enabled = Boolean(state.stems?.enabled);
  $('#sound-controls').classList.toggle('hidden', !enabled);
  if (!enabled) return;
  // A mesma música pode estar separada em outro item da fila: aqui vale o modo da que está tocando.
  const info = cur.separate ? K.stemInfo(state, cur.video.videoId) : { ready: false, label: '' };
  const mix = state.player.mix || { vocals: 0, band: 1 };
  document.querySelectorAll('#sound-controls .sound-only').forEach((el) => el.classList.toggle('hidden', !info.ready));
  $('#sound-off').classList.toggle('hidden', info.ready);
  const waiting = K.waitingStems(state, cur);
  $('#sound-off').textContent = waiting ? `A TV espera: ${info.label}` : cur.separate ? `Áudio original · ${info.label}` : 'Áudio original';
  // Esperando: "Tocar já" passa para original. Original: oferece separar (troca sozinha quando ficar pronto).
  const btn = $('#btn-skip-wait');
  btn.classList.toggle('hidden', info.ready || (cur.separate && !waiting));
  btn.textContent = waiting ? '▶ Tocar já com áudio original' : '🎚 Separar voz e banda';
  $('#mix-vocals').textContent = K.pct(mix.vocals);
  $('#mix-band').textContent = K.pct(mix.band);
  $('#mix-guide').classList.toggle('on', mix.vocals > 0);
  $('#tone').textContent = K.fmtTone(cur.tone);
  $('#tone-reset').disabled = !cur.tone;
}
// Tom (spec 009): −1 e +1 somam meio tom; 0 volta ao original.
document.querySelectorAll('#sound-controls [data-tone]').forEach((b) => b.addEventListener('click', () => {
  const cur = state?.player.current;
  if (!cur) return;
  const step = Number(b.dataset.tone);
  socket.emit('tone:set', step ? { id: cur.id, step } : { id: cur.id, tone: 0 }, (res) => {
    if (!res?.ok) toast(res?.error || 'Não deu para mudar o tom', 'error');
  });
}));
document.querySelectorAll('#sound-controls [data-mix]').forEach((b) => b.addEventListener('click', () => {
  const mix = state?.player.mix || { vocals: 0, band: 1 };
  const kind = b.dataset.mix;
  if (kind === 'guide') return socket.emit('mix:set', { guide: true });
  socket.emit('mix:set', { [kind]: Math.round((mix[kind] + Number(b.dataset.step)) * 10) / 10 });
}));

$('#btn-skip-wait').addEventListener('click', () => {
  const cur = state?.player.current;
  if (cur) setAudio(cur, !cur.separate);
});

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

$('#history').addEventListener('click', async (e) => {
  const btn = e.target.closest('.again');
  if (!btn) return;
  const historyId = btn.closest('li').dataset.id;
  const singer = await ensureSinger();
  if (!singer) return;
  btn.disabled = true;
  socket.emit('queue:readd', { historyId, singer }, (res) => {
    btn.disabled = false;
    if (!res?.ok) return toast(res?.error || 'Não consegui readicionar', 'error');
    const pos = state ? state.queue.findIndex((i) => i.id === res.item.id) + 1 : 0;
    toast(pos > 0 ? `De volta à fila! Posição ${pos}.` : 'De volta! Já vai tocar.');
  });
});

$('#queue').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('li').dataset.id;
  const idx = state.queue.findIndex((i) => i.id === id);
  if (btn.dataset.act === 'up') socket.emit('queue:move', { id, to: idx - 1 });
  if (btn.dataset.act === 'remove') {
    const item = state.queue[idx];
    if (await ask({ title: 'Remover da fila?', text: `"${item.video.title}" · ${item.singer}`, ok: 'Remover', danger: true })) socket.emit('queue:remove', { id });
  }
  if (btn.dataset.act === 'lyrics') openLyricsPicker(state.queue[idx]);
  if (btn.dataset.act === 'audio') setAudio(state.queue[idx], !state.queue[idx].separate);
});

// ---------- Controles ----------
$('#btn-play').addEventListener('click', () => socket.emit(state.player.status === 'paused' ? 'player:play' : 'player:pause'));
$('#btn-skip').addEventListener('click', async () => {
  const cur = state?.player.current;
  const ok = await ask({ title: 'Pular a música atual?', text: cur ? `"${cur.video.title}" · ${cur.singer}` : '', ok: 'Pular', danger: true });
  if (ok) socket.emit('player:skip');
});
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
