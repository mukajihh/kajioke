/* global io, K */
import { etaList, minutesLabel, nextTurn, queueEnd } from '/queue-eta.js';
import { limitReason, placeFor } from '/turns.js';
import { activeQueue, isAway, nextIndex, sameSinger } from '/away.js';
import { shortTitle, songParts } from '/title.js';
import { captionFor as captionOf, captionLabel, pickTrack } from '/captions.js';
import { prepText } from '/stem-models.js';

const { $, esc, icon, setHtml } = K;
const $$ = (sel) => document.querySelectorAll(sel);
const socket = io({ auth: { token: localStorage.getItem('adminToken') } }); // quem entrou no admin continua podendo tudo aqui
let state = null;
let amAdmin = false;
/** O admin deixa todo mundo fazer isto? 'skip', 'order' ou 'adjust' (spec 024). O servidor também confere. */
const can = (what) => amAdmin || state?.settings?.[what] !== 'admin';
const captionFor = (item) => captionOf(item, { allowAuto: state?.settings?.autoCaptions !== false });

// ---------- Conversa com o karaokê ----------
/** Envia um pedido. Sem conexão, avisa em vez de guardar: um toque antigo não pode valer minutos depois. */
function send(event, payload, done) {
  if (!socket.connected) return toast('Sem conexão com o karaokê', 'error');
  socket.emit(event, payload ?? {}, (res) => {
    if (!res?.ok) return toast(res?.error || 'Não deu certo. Tente de novo.', 'error');
    done?.(res);
  });
}
const hello = () => socket.emit('hello', { role: 'phone' }, (res) => { amAdmin = Boolean(res?.admin); render(); });
socket.on('connect', () => { hello(); setOffline(false); });
socket.on('admin:out', hello);
socket.on('disconnect', () => setOffline(true));
socket.on('connect_error', () => setOffline(true));
function setOffline(on) {
  document.body.classList.toggle('offline-now', on);
  $('#offline').classList.toggle('hidden', !on);
}
socket.on('state', (s) => {
  // O Kajiokê se atualizou (spec 025): abre a página nova, menos se a pessoa estiver no meio de alguma coisa.
  if (state && s.version !== state.version && !$('dialog[open]')) return location.reload();
  state = { ...s, version: state?.version ?? s.version };
  render();
});
socket.on('updating', () => toast('O Kajiokê está se atualizando e volta em instantes'));
socket.on('player:position', ({ itemId, position, duration }) => {
  if (state?.player.current?.id !== itemId) return;
  Object.assign(state.player, { position, duration });
  renderTimes();
});

async function getJson(url) {
  const res = await fetch(url).catch(() => { throw new Error('Sem conexão com o karaokê'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Algo deu errado');
  return data;
}

// ---------- Aviso rápido ----------
/** Texto dentro de um span: em fundo colorido, o CSS o pinta de um jeito que o modo escuro forçado do navegador não clareia (spec 016). */
function setLabel(el, text) { setHtml(el, `<span>${esc(text)}</span>`); }

/** Passa o logo para canvas, que o modo escuro forçado do navegador não escurece (spec 016). */
for (const img of $$('img.brand, img.mascot')) {
  img.decode().then(() => {
    const canvas = document.createElement('canvas');
    canvas.className = img.className;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d').drawImage(img, 0, 0);
    img.replaceWith(canvas);
  }).catch(() => { /* fica a imagem */ });
}

let toastTimer;
function toast(message, kind = 'info') {
  const el = $('#toast');
  setLabel(el, message);
  // Reabrir como popover põe o aviso acima do painel que estiver aberto.
  // Navegador antigo, sem popover: ele aparece por baixo do painel.
  if (el.matches('.show')) el.hidePopover?.();
  el.showPopover?.();
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; el.hidePopover?.(); }, 3500);
}
socket.on('toast', ({ message, kind }) => toast(message, kind));

// ---------- Painéis ----------
for (const dlg of $$('dialog')) {
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || (e.target === dlg && dlg.classList.contains('sheet') && outside(dlg, e))) dlg.close();
  });
  dlg.addEventListener('close', lockPage);
}
function outside(dlg, e) {
  const r = dlg.getBoundingClientRect();
  return e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right;
}
function openDialog(dlg) {
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelectorAll('.pane').forEach((p) => { p.scrollTop = 0; });
  lockPage();
}
function lockPage() {
  document.body.classList.toggle('locked', Boolean($('dialog[open]')));
  $('meta[name="theme-color"]').content = $('#control').open ? '#5B1FD1' : '#130A26';
}

/** O Safari contorna de amarelo o botão que recebe o foco do painel mesmo quando ele abre com um toque. O contorno só aparece depois que alguém navega pelo teclado. */
const byKeys = (on) => document.documentElement.classList.toggle('by-keys', on);
document.addEventListener('pointerdown', () => byKeys(false), true);
document.addEventListener('keydown', (e) => { if (/^(Tab|Arrow)/.test(e.key)) byKeys(true); }, true);

/**
 * Pergunta curta. Devolve true/false (confirmação) ou o texto/null (com input).
 * @param {{title: string, text?: string, ok: string, cancel: string, danger?: boolean, input?: {value?: string, placeholder?: string}}} o
 */
function ask(o) {
  const dlg = $('#ask');
  const input = $('#ask-input');
  $('#ask-title').textContent = o.title;
  $('#ask-text').textContent = o.text || '';
  setLabel($('#ask-ok'), o.ok);
  $('#ask-ok').className = `btn ${o.danger ? 'danger' : 'primary'}`;
  $('#ask-cancel').textContent = o.cancel;
  input.classList.toggle('hidden', !o.input);
  input.value = o.input?.value || '';
  input.placeholder = o.input?.placeholder || '';
  return new Promise((resolve) => {
    let result = o.input ? null : false;
    $('#ask-form').onsubmit = (e) => {
      e.preventDefault();
      if (o.input && !input.value.trim()) return input.focus();
      result = o.input ? input.value.trim() : true;
      dlg.close();
    };
    $('#ask-cancel').onclick = () => dlg.close();
    dlg.addEventListener('close', () => resolve(result), { once: true });
    openDialog(dlg);
    if (o.input) input.focus(); else $('#ask-cancel').focus();
  });
}

// ---------- Nome de quem canta ----------
const myName = () => localStorage.getItem('singer') || '';
function saveName(name) { localStorage.setItem('singer', name); render(); }
/** Pede o nome num painel e guarda. Devolve null se a pessoa desistir. */
async function editName() {
  const name = await ask({
    title: myName() ? 'Trocar seu nome' : 'Qual é o seu nome?', text: 'Ele aparece na TV quando chegar a sua vez.',
    ok: 'Salvar', cancel: 'Cancelar', input: { value: myName(), placeholder: 'Como te chamam?' },
  });
  if (name) saveName(name);
  return name;
}
$('#me').addEventListener('click', () => { if (!myName()) return editName(); openDialog($('#me-panel')); });
$('#me-rename').addEventListener('click', () => { $('#me-panel').close(); editName(); });
$('#me-away').addEventListener('click', () => { const away = isAway(state, myName()); $('#me-panel').close(); setMyAway(!away); });
/** Nome no alto de Cantar e o painel dele, com ficar ausente e voltar (spec 022). */
function renderMe() {
  const away = isAway(state, myName());
  setText('#me-name', myName() || 'Seu nome');
  $('#me-icon').setAttribute('href', `/icons.svg#${away ? 'coffee' : 'user-round'}`);
  $('#me').setAttribute('aria-label', !myName() ? 'Dizer seu nome' : `${myName()}${away ? ', ausente' : ''}. Ficar ausente ou trocar o nome`);
  setText('#me-panel-name', myName());
  awayLabels('#me-away', away);
}
function awayLabels(id, away) {
  setText(`${id}-title`, away ? 'Voltar para a fila' : 'Ficar ausente');
  setText(`${id}-info`, away ? 'Suas músicas tocam quando chegar a vez' : 'A fila passa direto por você até você voltar');
}

// ---------- Abas ----------
$$('.tabs button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
function showTab(name) {
  $$('.tabs button').forEach((b) => { if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('#tab-search').classList.toggle('hidden', name !== 'search');
  $('#tab-queue').classList.toggle('hidden', name !== 'queue');
  scrollToTop();
}
function scrollToTop() { for (const el of [document.scrollingElement, ...$$('.scroll')]) el.scrollTop = 0; }
/** Liga um grupo de abas: marca a escolhida e mostra o painel dela. */
function wireTabs(attr, panels) {
  const buttons = [...$$(`[data-${attr}]`)];
  const select = (name) => {
    for (const b of buttons) b.setAttribute('aria-selected', String(b.dataset[attr] === name));
    for (const [k, sel] of Object.entries(panels)) $(sel).classList.toggle('hidden', k !== name);
  };
  buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset[attr])));
  return select;
}
const showQueuePane = wireTabs('queue', { next: '#queue-next', history: '#queue-history' });
$$('[data-queue]').forEach((b) => b.addEventListener('click', scrollToTop));
const showControlPane = wireTabs('ctl', { sound: '#ctl-sound', lyrics: '#ctl-lyrics', screen: '#ctl-screen' });

// ---------- Busca ----------
const looksLikeLink = (s) => /(youtube\.com|youtu\.be)\//i.test(s) || /^[\w-]{11}$/.test(s);
let results = null;   // null = tela inicial
let searchSeq = 0;    // uma busca nova descarta a resposta da anterior
let onlyKaraoke = false;

$('#search-form').addEventListener('submit', (e) => { e.preventDefault(); $('#q').blur(); search(); });
$('#q').addEventListener('input', () => {
  $('#q-clear').classList.toggle('hidden', !$('#q').value);
  if (!$('#q').value) closeResults();
});
$('#q-clear').addEventListener('click', () => { $('#q').value = ''; $('#q-clear').classList.add('hidden'); closeResults(); $('#q').focus(); });
$$('#filters button').forEach((b) => b.addEventListener('click', () => {
  onlyKaraoke = b.dataset.karaoke === '1';
  $$('#filters button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  if ($('#q').value.trim()) search();
}));

function closeResults() { searchSeq += 1; results = null; scrollToTop(); searchMessage(''); renderResults(); }
function searchMessage(text) {
  $('#search-msg').textContent = text;
  $('#search-msg').classList.toggle('hidden', !text);
}
async function search() {
  const q = $('#q').value.trim();
  if (!q) return;
  const seq = ++searchSeq;
  results = [];
  scrollToTop();
  renderResults();
  searchMessage('Buscando…');
  try {
    const found = looksLikeLink(q)
      ? [(await getJson(`/api/video?url=${encodeURIComponent(q)}`)).video]
      : (await getJson(`/api/search?q=${encodeURIComponent(q)}&karaoke=${onlyKaraoke ? 1 : 0}`)).results;
    if (seq !== searchSeq) return;
    results = found;
    searchMessage(found.length ? '' : 'Nada encontrado. Tente outro nome.');
    renderResults();
  } catch (err) {
    if (seq === searchSeq) searchMessage(err.message);
  }
}

const KINDS = { oficial: 'Clipe oficial', karaoke: 'Karaokê' };
const videoInfo = (v) => [v.channel, v.durationText, KINDS[v.kind]].filter(Boolean).join(' · ');
function renderResults() {
  $('#home').classList.toggle('hidden', results !== null);
  $('#search-head').classList.toggle('hidden', results !== null);
  $('#results').classList.toggle('hidden', results === null);
  const queued = new Set(state?.queue.map((i) => i.video.videoId));
  setHtml($('#results'), (results || []).map((v, i) => `
    <li>
      <img src="${esc(v.thumbnail)}" alt="" loading="lazy">
      <div class="meta"><span class="title">${esc(v.title)}</span><span class="sub">${esc(videoInfo(v))}</span></div>
      <button class="add ${queued.has(v.videoId) ? 'done' : ''}" data-i="${i}" aria-label="${queued.has(v.videoId) ? 'Já está na fila. Colocar de novo' : 'Colocar na fila'}">${queued.has(v.videoId) ? icon('check') : icon('plus')}</button>
    </li>`).join(''));
}
$('#results').addEventListener('click', (e) => {
  const btn = e.target.closest('.add');
  if (btn) openAdd(results[btn.dataset.i]);
});

// ---------- Entrar na fila ----------
let adding = null;
/** A última escolha da pessoa vale até o admin mudar como a música entra na fila (spec 024). */
function mySound() {
  const party = state?.settings?.sound || 'band';
  return (localStorage.getItem('soundParty') || 'band') === party ? localStorage.getItem('sound') || party : party;
}
function saveSound(sound) { localStorage.setItem('sound', sound); localStorage.setItem('soundParty', state?.settings?.sound || 'band'); }
function openAdd(video) {
  adding = video;
  const stems = Boolean(state?.stems?.enabled);
  const karaoke = video.kind === 'karaoke';
  $('#add-thumb').src = video.thumbnail;
  $('#add-title').textContent = shortTitle(video.title);
  $('#add-info').textContent = videoInfo(video);
  $('#add-sound').classList.toggle('hidden', !stems);
  $('#add-band-hint').textContent = karaoke ? 'Esta versão já deve vir sem a voz do artista.' : `Sem a voz do artista. ${prepText(state?.stems?.seconds) || 'A banda é preparada enquanto você espera.'}`;
  // Versão karaokê já vem sem voz: não vale a pena separar.
  const band = !karaoke && mySound() === 'band';
  $(`#add-sound input[value="${band ? 1 : 0}"]`).checked = true;
  $('#add-singer').value = myName();
  showNameField(!myName());
  renderAdd();
  openDialog($('#add'));
  if (!myName()) $('#add-singer').focus(); else $('#add-ok').focus();
}
function showNameField(on) {
  $('#add-name').classList.toggle('hidden', !on);
  $('#add-who').classList.toggle('hidden', on);
  $('#add-name label').textContent = myName() ? 'Quem canta' : 'Qual é o seu nome?';
  $('#add-name-hint').textContent = myName() ? 'Vale só para esta música.' : 'Ele aparece na TV quando chegar a sua vez.';
}
$('#add-who-edit').addEventListener('click', () => { showNameField(true); $('#add-singer').select(); });

/** O que muda com o painel aberto: aviso de repetida e tempo até cantar. */
function renderAdd() {
  if (!adding || !state) return;
  const id = adding.videoId;
  const { queue, player } = state;
  const at = queue.findIndex((i) => i.video.videoId === id);
  const playing = player.current?.video.videoId === id;
  const repeated = at >= 0 || playing;
  $('#add-warning').classList.toggle('hidden', !repeated);
  if (at >= 0) {
    const eta = etaList(state, player.position)[at];
    const wait = eta == null ? 'agora' : minutesLabel(eta); // quem está ausente não tem previsão
    const who = sameSinger(queue[at].singer, myName()) ? 'Você' : queue[at].singer;
    $('#add-warning-text').textContent = `${who} já colocou esta música na fila${wait === 'agora' ? '' : `, daqui a ${wait}`}.`;
  } else if (playing) $('#add-warning-text').textContent = 'Esta música está tocando agora.';
  setLabel($('#add-ok'), repeated ? 'Colocar mesmo assim' : 'Entrar na fila');
  $('#add-who-name').textContent = myName();
  const singer = $('#add-singer').value.trim() || myName();
  const wait = minutesLabel(queueEnd(state, player.position, placeFor(state, singer, state.settings.rotate)));
  const full = limitReason(state, singer, state.settings.limit);
  $('#add-ok').classList.toggle('hidden', Boolean(full));
  $('#add-when').textContent = full ? `${full}.` : isAway(state, $('#add-singer').value) ? 'Você está ausente: a fila passa direto por você até você voltar'
    : !player.current && !queue.length ? 'Começa na TV em seguida' : wait === 'agora' ? 'Você canta logo em seguida' : `Você canta em cerca de ${wait}`;
}
$('#add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const singer = $('#add-singer').value.trim();
  if (!singer) { showNameField(true); return $('#add-singer').focus(); }
  const separate = Boolean(state?.stems?.enabled) && $('#add-sound input[value="1"]').checked;
  if (state?.stems?.enabled && adding.kind !== 'karaoke') saveSound(separate ? 'band' : 'original');
  const video = adding;
  $('#add-ok').disabled = true;
  setTimeout(() => { $('#add-ok').disabled = false; }, 1200); // evita entrar duas vezes com um toque duplo
  send('queue:add', { video, singer, separate }, ({ item }) => {
    if (!myName()) saveName(singer);
    $('#add').close();
    joined(item);
  });
});
function joined(item) {
  if (isAway(state, item.singer)) return toast(`${shortTitle(item.video.title)} entrou na fila e espera você voltar`);
  const pos = state ? state.queue.findIndex((i) => i.id === item.id) + 1 : 0;
  toast(pos > 0 ? `${shortTitle(item.video.title)} entrou na fila, na posição ${pos}` : 'Já vai tocar na TV');
}

// ---------- Cantar de novo ----------
const historyRow = (h, sub) => `
  <li>
    ${K.thumb(h.video)}
    <div class="meta"><span class="title">${esc(shortTitle(h.video.title))}</span><span class="sub">${esc(sub)}</span></div>
    <button class="again" data-id="${esc(h.id)}" aria-label="Cantar ${esc(shortTitle(h.video.title))} de novo">De novo</button>
  </li>`;
for (const sel of ['#today-list', '#history']) $(sel).addEventListener('click', async (e) => {
  const btn = e.target.closest('.again');
  if (!btn) return;
  const singer = myName() || await editName();
  if (singer) send('queue:readd', { historyId: btn.dataset.id, singer }, ({ item }) => joined(item));
});

// ---------- Desenho das telas ----------
function render() {
  renderMe();
  if (!state) return;
  renderResults();
  renderHistory();
  renderOptions();
  renderControl();
  renderTimes();
}

/** Tudo o que depende do ponto da música: roda a cada segundo. */
function renderTimes() {
  renderTurn();
  renderQueue();
  renderAdd();
  renderPlaying();
}

function renderTurn() {
  const { player } = state;
  const away = isAway(state, myName());
  const turn = away ? null : nextTurn(state, myName(), player.position);
  $('#stage-free').classList.toggle('hidden', Boolean(player.current || activeQueue(state).length || away));
  $('#turn').classList.toggle('hidden', !turn);
  $('#turn-away').classList.toggle('hidden', !away);
  $('#queue-away').classList.toggle('hidden', !away);
  if (away) {
    const mine = state.queue.filter((i) => sameSinger(i.singer, myName()));
    setText('#turn-away-what', `A fila passa direto por você. ${!mine.length ? 'As músicas que você colocar esperam' : `${shortTitle(mine[0].video.title)} ${mine.length > 1 ? 'e as outras guardam' : 'guarda'} o lugar até`} você voltar.`);
  }
  $('#home-empty').classList.toggle('hidden', !$('#stage-free').classList.contains('hidden') || away || !$('#today').classList.contains('hidden'));
  if (!turn) return;
  const title = shortTitle(turn.item.video.title);
  const wait = minutesLabel(turn.seconds);
  $('#turn').classList.toggle('soon', turn.index <= 0);
  if (turn.index < 0) {
    setText('#turn-label', 'O palco é seu');
    setText('#turn-when', 'É a sua vez');
    setText('#turn-what', `${title}. Toque para abrir o controle.`);
  } else if (turn.index === 0) {
    setText('#turn-label', 'Prepare-se');
    setText('#turn-when', wait === 'agora' ? 'É agora' : `${wait === '1 min' ? 'Falta' : 'Faltam'} ${wait}`);
    setText('#turn-what', player.current ? `${title} entra logo depois de ${player.current.singer}.` : `${title} é a próxima.`);
  } else {
    setText('#turn-label', 'Sua vez');
    setText('#turn-when', `Em ${wait}`);
    setText('#turn-what', `${title}. ${turn.index === 1 ? 'Falta 1 música' : `Faltam ${turn.index} músicas`} antes da sua.`);
  }
}
function setText(sel, text) { const el = $(sel); if (el.textContent !== text) el.textContent = text; }
$('#turn').addEventListener('click', () => {
  if (nextTurn(state, myName())?.index < 0) return openControl();
  showTab('queue');
  showQueuePane('next');
});

function renderHistory() {
  const hist = state.history || [];
  const today = hist.filter((h) => Date.now() - h.playedAt < 12 * 3600 * 1000).slice(0, 5);
  $('#today').classList.toggle('hidden', !today.length);
  setHtml($('#today-list'), today.map((h) => historyRow(h, `${h.singer} cantou ${K.timeAgo(h.playedAt)}`)).join(''));
  $('#history-empty').classList.toggle('hidden', hist.length > 0);
  setHtml($('#history'), hist.map((h) => historyRow(h, [h.singer, K.timeAgo(h.playedAt), h.tone ? `tom ${K.fmtTone(h.tone)}` : ''].filter(Boolean).join(' · '))).join(''));
}

// ---------- Fila ----------
function songStatus(item) {
  const out = [];
  if (state.stems?.enabled) {
    const info = K.stemInfo(state, item.video.videoId);
    if (!item.separate) { if (item.lyricsStatus !== 'none') out.push('música original'); }
    else if (info.failed) out.push('original, não deu para separar');
    else out.push(info.ready ? info.label : info.progress ? `preparando, ${info.progress}%` : 'banda na espera');
  }
  if (captionFor(item)) out.push('legenda do YouTube');
  else if (item.lyricsStatus === 'none') out.push('sem letra');
  return out;
}
function renderQueue() {
  const { queue, player } = state;
  setLabel($('#queue-count'), String(queue.length));
  $('#queue-total').classList.toggle('hidden', !activeQueue(state).length);
  setText('#queue-total-time', minutesLabel(queueEnd(state, player.position)));
  $('#queue-empty').classList.toggle('hidden', queue.length > 0);
  $('#queue-hint').classList.toggle('hidden', !queue.length);
  setText('#queue-hint', can('order') ? 'Arraste pelos pontinhos para mudar a ordem. Toque na música para ver mais.' : 'Toque na música para ver mais.');
  $('#queue').classList.toggle('fixed', !can('order'));
  if (drag) return; // redesenhar agora tiraria a música do dedo
  const etas = etaList(state, player.position);
  setHtml($('#queue'), queue.map((item, i) => {
    const mine = sameSinger(item.singer, myName());
    const title = esc(shortTitle(item.video.title));
    const { track, artist } = songParts(item);
    const status = songStatus(item).join(' · ');
    const away = etas[i] == null;
    return `
    <li data-id="${esc(item.id)}" class="${mine ? 'mine' : ''}${away ? ' away' : ''}">
      <button class="grip" aria-label="Mudar ${title} de lugar. Use as setas para cima e para baixo.">${icon('grip-vertical')}</button>
      <button class="open" aria-haspopup="dialog">
        ${K.thumb(item.video)}
        <span class="meta">
          <span class="title">${esc(track)}</span>
          ${artist ? `<span class="artist">${esc(artist)}</span>` : ''}
          ${status ? `<span class="sub">${esc(status)}</span>` : ''}
          <span class="foot"><span class="singer">${icon('mic-vocal')}${mine ? 'Você' : esc(item.singer)}</span><span class="when">${away ? 'Ausente' : minutesLabel(etas[i])}</span></span>
        </span>
      </button>
    </li>`;
  }).join(''));
}
$('#queue').addEventListener('click', (e) => {
  if (e.target.closest('.open')) openOptions(e.target.closest('li').dataset.id);
});
$('#queue').addEventListener('keydown', (e) => {
  const grip = e.target.closest('.grip');
  const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!grip || !step) return;
  e.preventDefault();
  const { id } = grip.closest('li').dataset;
  moveSong(id, state.queue.findIndex((i) => i.id === id) + step);
  $(`#queue li[data-id="${id}"] .grip`)?.focus();
});
/** Muda na tela na hora; o servidor confirma com o estado novo. */
function moveSong(id, to) {
  const from = state.queue.findIndex((i) => i.id === id);
  if (from < 0 || to < 0 || to >= state.queue.length || to === from) return renderQueue();
  if (!socket.connected) { renderQueue(); return toast('Sem conexão com o karaokê', 'error'); }
  state.queue.splice(to, 0, ...state.queue.splice(from, 1));
  renderQueue();
  send('queue:move', { id, to });
}

// Arrastar pelos pontinhos: a música segue o dedo e as outras abrem espaço.
const EDGE = 60; // px perto da borda em que a lista rola sozinha
let drag = null;
$('#queue').addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.grip');
  if (!grip || e.button || drag) return;
  const li = grip.closest('li');
  const rows = [...$('#queue').children];
  const tops = rows.map((r) => r.offsetTop);
  const from = rows.indexOf(li);
  const pane = $('#queue-next');
  const box = getComputedStyle(pane).overflowY === 'auto' ? pane : document.scrollingElement; // deitado, rola a página
  const end = box.scrollHeight - box.clientHeight; // a música arrastada não pode esticar a lista
  // Quanto os vizinhos andam para fechar o lugar da música: a altura dela com a margem entre os cartões.
  const gap = from + 1 < rows.length ? tops[from + 1] - tops[from] : from ? tops[from] + li.offsetHeight - tops[from - 1] - rows[from - 1].offsetHeight : 0;
  drag = { li, rows, tops, gap, box, from, to: from, startY: e.clientY + box.scrollTop, y: e.clientY, id: li.dataset.id };
  grip.setPointerCapture(e.pointerId);
  li.classList.add('dragging');
  $('#queue').classList.add('sorting');
  drag.scroll = setInterval(() => {
    const bottom = window.innerHeight - $('.dock').offsetHeight;
    const top = box === pane ? pane.getBoundingClientRect().top : 0;
    const by = drag.y < top + EDGE ? -8 : drag.y > bottom - EDGE ? 8 : 0;
    if (by) { box.scrollTop = Math.min(end, box.scrollTop + by); placeDrag(); }
  }, 16);
});
$('#queue').addEventListener('pointermove', (e) => { if (drag) { drag.y = e.clientY; placeDrag(); } });
function placeDrag() {
  const { li, rows, tops, box, from, gap } = drag;
  const dy = drag.y + box.scrollTop - drag.startY;
  const mid = tops[from] + dy + li.offsetHeight / 2;
  drag.to = Math.max(0, tops.filter((t, i) => i !== from && mid > t + rows[i].offsetHeight / 2).length);
  li.style.transform = `translateY(${dy}px)`;
  rows.forEach((r, i) => {
    if (r === li) return;
    const shift = i > from && i <= drag.to ? -gap : i < from && i >= drag.to ? gap : 0;
    r.style.transform = shift ? `translateY(${shift}px)` : '';
  });
}
function endDrag(e) {
  if (!drag) return;
  const { li, rows, id, to, scroll } = drag;
  clearInterval(scroll);
  drag = null;
  li.classList.remove('dragging');
  $('#queue').classList.remove('sorting');
  for (const r of rows) r.style.transform = '';
  if (e.type === 'pointerup') moveSong(id, to); else renderQueue();
}
$('#queue').addEventListener('pointerup', endDrag);
$('#queue').addEventListener('pointercancel', endDrag);

// ---------- Opções de uma música da fila ----------
let optionsId = null;
function openOptions(id) { optionsId = id; renderOptions(); openDialog($('#options')); }
$('#options').addEventListener('close', () => { optionsId = null; });
function renderOptions() {
  if (!optionsId) return;
  const i = state.queue.findIndex((x) => x.id === optionsId);
  if (i < 0) return $('#options').close(); // tocou ou saiu da fila
  const item = state.queue[i];
  const eta = etaList(state, state.player.position)[i];
  const away = eta == null;
  const wait = minutesLabel(eta);
  const mine = sameSinger(item.singer, myName());
  $('#opt-thumb').src = item.video.thumbnail;
  setText('#opt-title', shortTitle(item.video.title));
  setText('#opt-info', away ? `${item.singer} está ausente` : wait === 'agora' ? `${item.singer} canta agora` : `${item.singer} canta em ${wait}`);
  $('#opt-first').classList.toggle('hidden', away || i === nextIndex(state) || !can('order'));
  $('#opt-remove').classList.toggle('hidden', !mine && !can('order'));
  $('#opt-lyrics').classList.toggle('hidden', !mine && !can('adjust'));
  $('#opt-away').classList.toggle('hidden', !mine);
  awayLabels('#opt-away', away);
  setText('#opt-lyrics-info', lyricsText(item));
  $('#opt-sound').classList.toggle('hidden', !state.stems?.enabled || (!mine && !can('adjust')));
  setText('#opt-sound-title', item.separate ? 'Som: só a banda' : 'Som: música original');
  setText('#opt-sound-info', item.separate ? 'Toque para ouvir a música original' : 'Toque para tirar a voz do artista');
}
const optionsItem = () => state.queue.find((x) => x.id === optionsId);
$('#opt-first').addEventListener('click', () => {
  const item = optionsItem();
  $('#options').close();
  if (item) send('queue:move', { id: item.id, to: 0 }, () => toast(`${item.singer} canta em seguida`));
});
$('#opt-lyrics').addEventListener('click', () => { const item = optionsItem(); $('#options').close(); openLyricsPicker(item); });
$('#opt-sound').addEventListener('click', () => { const item = optionsItem(); if (item) setAudio(item, !item.separate); });
function setMyAway(away) {
  send('singer:away', { singer: myName(), away }, () => toast(away ? 'Você está ausente. A fila passa direto por você.' : 'Você voltou para a fila'));
}
$('#opt-away').addEventListener('click', () => { const away = isAway(state, myName()); $('#options').close(); setMyAway(!away); });
for (const b of $$('[data-back]')) b.addEventListener('click', () => setMyAway(false));
$('#opt-remove').addEventListener('click', () => {
  const item = optionsItem();
  $('#options').close();
  if (item) send('queue:remove', { id: item.id, singer: myName() }, () => toast(`${shortTitle(item.video.title)} saiu da fila`));
});
const lyricsText = (item) => captionFor(item) ? `Legenda do YouTube, ${captionLabel(captionFor(item))}` : [item.lyrics?.artist, K.lyricsLabel(item)].filter(Boolean).join(', ');
const setAudio = (item, separate) => send('queue:audio', { id: item.id, separate, singer: myName() });

// ---------- Barra roxa e Controle ----------
function openControl() {
  if (!state?.player.current) return;
  showControlPane('sound');
  openDialog($('#control'));
}
$('#mini-open').addEventListener('click', openControl);
$('#mini-up').addEventListener('click', openControl);
$('#ctl-close').addEventListener('click', () => $('#control').close());

/** A TV está parada esperando a banda ficar pronta? Com duração conhecida, ela já está tocando. */
const isWaiting = () => K.waitingStems(state, state.player.current) && !state.player.duration;

const seekBar = K.seekBar({
  input: $('#seek'), now: $('#time-now'), total: $('#time-total'),
  onSeek: (id, to) => send('player:seek', { id, to }),
  onDrag: (pos) => {
    const b = $('#seek-bubble');
    b.classList.toggle('hidden', pos == null);
    if (pos == null) return;
    setLabel(b, K.fmtTime(pos));
    b.style.setProperty('--at', pos / $('#seek').max);
  },
});

/** Título com as letras já tocadas em amarelo. Usa cor de texto, que o modo escuro forçado do navegador respeita. */
function paintTitle(el, title, part) {
  const letters = [...title];
  const at = Math.round(Math.max(0, Math.min(1, part || 0)) * letters.length);
  setHtml(el, `<span class="sung">${esc(letters.slice(0, at).join(''))}</span>${esc(letters.slice(at).join(''))}`);
}

/** Barra roxa e topo do Controle. */
function renderPlaying() {
  const { current: cur, status, position, duration } = state.player;
  $('#mini').classList.toggle('hidden', !cur);
  if (!cur) { if ($('#control').open) $('#control').close(); return; }
  const waiting = isWaiting();
  const live = Boolean(duration); // a TV já está tocando
  const stem = K.stemInfo(state, cur.video.videoId);
  const title = shortTitle(cur.video.title);
  const part = waiting ? stem.progress / 100 : duration ? position / duration : 0;
  const paused = status === 'paused';

  paintTitle($('#mini-title'), title, part);
  setText('#mini-sub', waiting ? `Preparando a banda, ${stem.progress}%` : paused ? 'Em pausa' : `${cur.singer} está cantando`);
  setHtml($('#mini-play'), icon(paused ? 'play' : 'pause'));
  $('#mini-play').disabled = waiting;

  setText('#ctl-state', waiting ? 'A TV está esperando' : 'Na TV agora');
  $('#ctl-title').parentElement.classList.toggle('long', title.length > 22);
  paintTitle($('#ctl-title'), title, part);
  setText('#ctl-singer', waiting ? `${cur.singer} canta assim que a banda ficar pronta` : `${cur.singer} está cantando`);
  $('#ctl-timeline').classList.toggle('hidden', waiting);
  $('#ctl-preparing').classList.toggle('hidden', !waiting);
  setText('#ctl-preparing-label', stem.label.charAt(0).toUpperCase() + stem.label.slice(1));
  setText('#ctl-preparing-pct', `${stem.progress}%`);
  setHtml($('#btn-play'), paused ? `${icon('play')}<span>Tocar</span>` : `${icon('pause')}<span>Pausar</span>`);
  $$('[data-live]').forEach((b) => { b.disabled = !live; });
  for (const b of $$('#btn-restart, #btn-skip, [data-seek]')) b.classList.toggle('hidden', !can('skip'));
  $('.ctl-body').classList.toggle('hidden', !can('adjust'));
  seekBar.update({ id: cur.id, position: live ? position : 0, duration: duration || cur.video.duration || 0, enabled: live && can('skip') });
}
const togglePlay = () => send(state.player.status === 'paused' ? 'player:play' : 'player:pause');
$('#mini-play').addEventListener('click', togglePlay);
$('#btn-play').addEventListener('click', togglePlay);
$('#btn-restart').addEventListener('click', () => send('player:restart'));
$$('[data-seek]').forEach((b) => b.addEventListener('click', () => send('player:seek', { id: state.player.current?.id, delta: Number(b.dataset.seek) })));
$('#btn-skip').addEventListener('click', async () => {
  const cur = state.player.current;
  const next = activeQueue(state)[0];
  if (!cur) return;
  const ok = await ask({
    title: `Pular ${shortTitle(cur.video.title)}?`,
    text: `${isWaiting() ? `${cur.singer} ainda não cantou.` : `${cur.singer} ainda está cantando.`} ${next ? `A próxima é ${next.singer}, com ${shortTitle(next.video.title)}.` : 'Não há mais ninguém na fila.'}`,
    ok: 'Pular música', cancel: 'Deixar tocar', danger: true,
  });
  if (!ok) return;
  // Enquanto a pergunta estava aberta, a música pode ter acabado: não pula a de outra pessoa.
  if (state.player.current?.id !== cur.id) return toast('A música já tinha mudado');
  send('player:skip');
});

/** Abas Som, Letra e Tela. */
function renderControl() {
  const { current: cur, lyricsOffset, lyricsStyle: st, queuePanel } = state.player;
  if (!cur) return;
  renderSound(cur);
  setSwitch('#btn-lyrics-toggle', K.lyricsOn(state.player));
  $('#d-lyrics').classList.toggle('hidden', typeof cur.showLyrics !== 'boolean');
  setSwitch('#style-by-word', st.byWord);
  $('#romaji-option').classList.toggle('hidden', !cur.lyrics?.romaji || Boolean(captionFor(cur)));
  setSwitch('#style-romaji', st.romaji);
  const korean = cur.lyrics?.romaji === 'ko';
  setText('#l-romaji', korean ? 'Letra coreana em alfabeto ocidental' : 'Letra japonesa em romaji');
  setText('#d-romaji', korean ? 'Convertida pelo app. Desligado, a TV mostra só o coreano.' : 'Convertida pelo app: a leitura de alguns kanjis pode sair errada. Desligado, a TV mostra só o japonês.');
  setText('#offset', K.fmtOffset(lyricsOffset));
  const caption = captionFor(cur);
  setText('#lyrics-name', caption ? 'Legenda do YouTube' : cur.lyrics?.track || 'Sem letra');
  setText('#lyrics-info', caption ? captionLabel(caption) : lyricsText(cur));
  setSwitch('#btn-captions', caption);
  $('#btn-captions').disabled = cur.captions?.length === 0;
  setText('#d-captions', cur.captions?.length === 0 ? 'Este vídeo não tem legenda no YouTube.' : 'Aparece no lugar da letra. Entra sozinha quando a letra não é encontrada.');
  setText('#style-size', K.pct(st.size));
  setSwitch('#style-shadow', st.shadow);
  setRadio('position', st.position);
  setRadio('panel', queuePanel);
}
const setSwitch = (sel, on) => $(sel).setAttribute('aria-checked', String(Boolean(on)));
const setRadio = (attr, value) => $$(`[data-${attr}]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset[attr] === value)));

function renderSound(cur) {
  const enabled = Boolean(state.stems?.enabled);
  const info = K.stemInfo(state, cur.video.videoId);
  const ready = Boolean(cur.separate && info.ready);
  const card = !cur.separate ? ['Tocando a música original', 'Dá para tirar a voz do artista. A troca acontece sozinha quando a banda ficar pronta.', 'Tirar a voz do artista']
    : info.failed ? ['Não deu para separar esta música', 'Ela toca com a voz do artista. Outra versão da música pode funcionar.', '']
      : isWaiting() ? ['Não quer esperar?', 'Comece já com a música original. Quando quiser, dá para tirar a voz aqui mesmo.', 'Tocar a original agora']
        : [`Preparando a banda, ${info.progress}%`, 'Por enquanto toca a música original. A troca acontece sozinha.', 'Ficar com a original'];
  $('#sound-card').classList.toggle('hidden', ready || !enabled);
  setText('#sound-card-title', card[0]);
  setText('#sound-card-text', card[1]);
  setLabel($('#sound-card-btn'), card[2] || '');
  $('#sound-card-btn').classList.toggle('hidden', !card[2]);
  $('#sound-note').classList.toggle('hidden', ready || info.failed || !enabled);
  $('#sound-original').classList.toggle('hidden', ready || isWaiting()); // som do vídeo (spec 014)
  $('#sound-on').classList.toggle('hidden', !ready);
  const mix = state.player.mix;
  for (const kind of ['vocals', 'band', 'original']) if (slider !== kind) paintSlider(kind, Math.round(mix[kind] * 100));
  setSwitch('#mix-guide', mix.vocals > 0);
  setText('#tone', cur.tone ? K.fmtTone(cur.tone) : '0');
  setText('#tone-key', K.keyName(info, cur.tone));
  $('#tone-reset').disabled = !cur.tone;
  setHtml($('#tone-ruler'), Array.from({ length: 13 }, (_, i) => i - 6).map((n) => (n === cur.tone && n ? `<i class="at"><span>${K.fmtTone(n)}</span></i>` : `<i class="${n ? '' : 'zero'}"></i>`)).join(''));
}
$('#sound-card-btn').addEventListener('click', () => { const cur = state.player.current; if (cur) setAudio(cur, !cur.separate); });
$('#use-original').addEventListener('click', () => { const cur = state.player.current; if (cur) setAudio(cur, false); });

let slider = null; // volume que está sob o dedo
function paintSlider(kind, value) {
  const input = $(`#mix-${kind}`);
  input.value = value;
  input.style.setProperty('--p', `${value}%`);
  setText(`#mix-${kind}-val`, `${value}%`);
}
$$('input[data-mix]').forEach((input) => {
  const kind = input.dataset.mix;
  let timer = null;
  const push = () => { clearTimeout(timer); timer = null; send('mix:set', { [kind]: Number(input.value) / 100 }); };
  // O dedo que rola a tela pode começar em cima do volume: quando o navegador assume a rolagem, o volume volta.
  let before = null;
  input.addEventListener('pointerdown', () => { before = Number(input.value); });
  input.addEventListener('pointercancel', () => { if (before == null) return; paintSlider(kind, before); before = null; push(); slider = null; });
  input.addEventListener('input', () => { slider = kind; paintSlider(kind, Number(input.value)); timer ||= setTimeout(push, 120); });
  input.addEventListener('change', () => { push(); slider = null; });
  input.addEventListener('blur', () => { slider = null; });
});
$('#mix-guide').addEventListener('click', () => send('mix:set', { guide: true }));
$$('[data-tone]').forEach((b) => b.addEventListener('click', () => {
  const id = state.player.current?.id;
  const step = Number(b.dataset.tone);
  send('tone:set', step ? { id, step } : { id, tone: 0 });
}));

$('#btn-lyrics-toggle').addEventListener('click', () => send('lyrics:toggle'));
$('#btn-captions').addEventListener('click', () => { const cur = state.player.current; if (cur) send('lyrics:captions', { itemId: cur.id, on: !captionFor(cur) }); });
$$('[data-offset]').forEach((b) => b.addEventListener('click', () => send('lyrics:offset', { delta: Number(b.dataset.offset) })));
$('#btn-lyrics-change').addEventListener('click', () => openLyricsPicker(state.player.current));
$$('[data-size]').forEach((b) => b.addEventListener('click', () => send('lyrics:style', { size: Number(b.dataset.size) })));
$$('[data-position]').forEach((b) => b.addEventListener('click', () => send('lyrics:style', { position: b.dataset.position })));
$('#style-shadow').addEventListener('click', () => send('lyrics:style', { shadow: 'toggle' }));
$('#style-romaji').addEventListener('click', () => send('lyrics:style', { romaji: 'toggle' }));
$('#style-by-word').addEventListener('click', () => send('lyrics:style', { byWord: 'toggle' }));
$$('[data-panel]').forEach((b) => b.addEventListener('click', () => send('queuePanel:set', { mode: b.dataset.panel })));

// ---------- Trocar a letra ----------
let pickerItem = null;
let lyricsSeq = 0;
function openLyricsPicker(item) {
  if (!item) return;
  pickerItem = item;
  $('#lq').value = item.lyrics ? `${item.lyrics.artist} ${item.lyrics.track}` : shortTitle(item.video.title).replace(/karaok[eê]/gi, '').trim();
  const { track, artist } = songParts(item);
  $('#ly-thumb').src = item.video.thumbnail;
  setText('#ly-track', track);
  setText('#ly-artist', artist || item.video.channel);
  const time = videoTime(item);
  setText('#ly-time', time ? `Vídeo de ${K.fmtTime(time)}` : '');
  openDialog($('#lyrics-dialog'));
  searchLyrics();
}
$('#lyrics-form').addEventListener('submit', (e) => { e.preventDefault(); $('#lq').blur(); searchLyrics(); });
/** Duração do vídeo; quando ele entrou por link, pode ser só a que a TV informa. */
const videoTime = (item) => item.video.duration || (item.id === state.player.current?.id ? state.player.duration : 0) || 0;
/** Duração da letra, com destaque quando é a do vídeo (até 1 s de diferença, como na busca). */
function lyricsTime(duration) {
  if (!duration) return '';
  const same = Math.abs(Math.round(duration) - Math.round(videoTime(pickerItem))) <= 1;
  return `<b class="${same ? 'same' : ''}">${K.fmtTime(Math.round(duration))}${same ? ', igual ao vídeo' : ''}</b>`;
}
/** Uma linha da lista de letras; a que está em uso não tem botão. */
function lyricsRow(title, artist, { duration, kind, id } = {}) {
  const info = [lyricsTime(duration), esc(kind || '')].filter(Boolean).join(' · ');
  return `
      <li>
        <div class="meta"><span class="title">${esc(title)}</span><span class="sub">${esc(artist)}</span>${info ? `<span class="sub">${info}</span>` : ''}</div>
        ${id == null ? `<span class="using">${icon('check')}Em uso</span>` : `<button class="use" data-id="${Number(id)}" aria-label="Usar a letra de ${esc(artist)}">Usar</button>`}
      </li>`;
}
const lyricsKind = (synced, words) => (words ? 'palavra por palavra' : synced ? 'sincronizada' : 'sem tempo');
/** A letra em uso abre a lista, mesmo que a busca não a encontre. */
function usingRow(item) {
  const { lyrics, lyricsStatus } = item;
  const caption = captionFor(item);
  if (caption) return lyricsRow('Legenda do YouTube', captionLabel(caption));
  if (lyrics) return lyricsRow(lyrics.track, lyrics.artist, { duration: lyrics.duration, kind: lyricsKind(lyrics.synced?.length, lyrics.timing === 'words' || lyrics.timing === 'voice') });
  return lyricsStatus === 'none' ? lyricsRow('Sem letra', 'Escolha uma abaixo para mostrar na TV') : '';
}
/** Legendas do vídeo que ainda dá para escolher (spec 018): a principal antes das letras, os outros idiomas no fim. */
function captionRows(item) {
  const using = captionFor(item)?.lang;
  const main = pickTrack(item.captions);
  const rows = (list) => list.filter((t) => t.lang !== using).map((t) => `
      <li>
        <div class="meta"><span class="title">Legenda do YouTube</span><span class="sub">${esc(captionLabel(t))}</span></div>
        <button class="use" data-caption="${esc(t.lang)}" aria-label="Usar a legenda do YouTube em ${esc(captionLabel(t))}">Usar</button>
      </li>`).join('');
  return [rows(main ? [main] : []), rows((item.captions || []).filter((t) => t !== main))];
}
async function searchLyrics() {
  const list = $('#lyrics-results');
  const seq = ++lyricsSeq;
  const [caption, otherCaptions] = captionRows(pickerItem);
  const using = usingRow(pickerItem) + caption;
  const inUse = captionFor(pickerItem) ? null : pickerItem.lyrics?.id;
  setHtml(list, `${using}<li class="msg">Buscando…</li>`);
  try {
    const { results: found } = await getJson(`/api/lyrics/search?q=${encodeURIComponent($('#lq').value)}`);
    if (seq !== lyricsSeq) return;
    const others = found.filter((r) => r.id !== inUse);
    const none = found.length ? 'Nenhuma outra letra encontrada.' : 'Nenhuma letra encontrada. Tente só o nome da música.';
    setHtml(list, using + (others.map((r) => lyricsRow(r.track, r.artist, { duration: r.duration, kind: lyricsKind(r.synced, r.words), id: r.id })).join('') || `<li class="msg">${none}</li>`) + otherCaptions);
  } catch (err) {
    if (seq === lyricsSeq) setHtml(list, `${using}<li class="msg">${esc(err.message)}</li>${otherCaptions}`);
  }
}
$('#lyrics-results').addEventListener('click', (e) => { const b = e.target.closest('.use'); if (!b) return;
  if (!b.dataset.caption) return setLyrics(Number(b.dataset.id));
  send('lyrics:captions', { itemId: pickerItem.id, on: true, lang: b.dataset.caption, singer: myName() }, () => {
    toast('Legenda do YouTube ligada');
    $('#lyrics-dialog').close();
  });
});
$('#btn-lyrics-none').addEventListener('click', () => setLyrics(null));
function setLyrics(lyricsId) {
  send('lyrics:set', { itemId: pickerItem.id, lyricsId, singer: myName() }, () => {
    toast(lyricsId == null ? 'A música fica sem letra' : 'Letra trocada');
    $('#lyrics-dialog').close();
  });
}

render();
setInterval(() => { if (state) renderHistory(); }, 30000); // "há 12 min" anda sozinho
