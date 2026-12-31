/* global io, K */
// Tela de admin (spec 024). O servidor confere cada pedido; aqui só se mostra o que vale agora e se envia a mudança.
import { etaList, minutesLabel, queueEnd } from '/queue-eta.js';
import { isAway, sameSinger } from '/away.js';

const { $, esc, icon, setHtml } = K;
const $$ = (sel) => document.querySelectorAll(sel);
const setText = (sel, text) => { const el = $(sel); if (el.textContent !== text) el.textContent = text; };
const label = (el, text) => setHtml(el, `<span>${esc(text)}</span>`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const LIMIT_MAX = 20;
const COUNTDOWNS = [3, 5, 10, 15, 20, 30, 45, 60];
const SPACES = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100];
const MODELS = {
  fast: ['Rápido', 'Prepara em menos tempo.'],
  detailed: ['Detalhado', 'Separa melhor em algumas músicas.'],
  choir: ['Com coro', 'Tira só a voz principal e deixa o coro na banda.'],
};
const PAGES = {
  festa: ['Festa', 'Regras da fila e o que os convidados podem fazer.', 'list-music'],
  tv: ['TV', 'O que aparece na tela da festa.', 'tv'],
  letra: ['Letra', 'Como a letra aparece na TV.', 'captions'],
  som: ['Som', 'Como as músicas tocam e são preparadas.', 'volume-2'],
  rede: ['Rede e acesso', 'Como os celulares entram na festa.', 'wifi'],
  // Telas de dentro: [título, explicação, ícone, seção de onde se abre]
  pessoas: ['Quem está na fila', 'A fila passa direto por quem está ausente.', '', 'festa'],
  modelos: ['Modelo de separação', 'O que tira a voz do artista.', '', 'som'],
};

const socket = io({ auth: { token: localStorage.getItem('adminToken') } });
let state = null;   // o mesmo que os celulares recebem
let admin = null;   // configurações, separação e acesso
let info = null;    // endereço e rede

function send(event, payload, done, undo) {
  if (!socket.connected) return toast('Sem conexão com o karaokê', 'error');
  socket.emit(event, payload ?? {}, (res) => {
    if (!res?.ok) { undo?.(); render(); return toast(res?.error || 'Não deu certo. Tente de novo.', 'error'); }
    done?.(res);
  });
}
/** Mostra a mudança na hora, para dois toques seguidos contarem. Se o servidor recusar, volta ao que era. */
function set(change) {
  const before = admin.settings;
  admin.settings = { ...before, ...change, ...(change.mix && { mix: { ...before.mix, ...change.mix } }) };
  render();
  send('admin:set', change, undefined, () => { admin.settings = before; });
}

let toastTimer;
function toast(message, kind = 'info') {
  const el = $('#toast');
  label(el, message);
  if (el.matches('.show')) el.hidePopover?.();
  el.showPopover?.();
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; el.hidePopover?.(); }, 3500);
}

// ---------- Entrada ----------
function hello() {
  socket.emit('admin:hello', {}, (res) => {
    $('#gate').classList.toggle('hidden', Boolean(res?.admin));
    $('#app').classList.toggle('hidden', !res?.admin);
    if (res?.admin) return loadInfo();
    for (const d of $$('dialog[open]')) d.close();
    localStorage.removeItem('adminToken');
    admin = null;
    setText('#gate-title', res?.closed ? 'Admin fechado' : 'Digite o PIN');
    setText('#gate-text', res?.closed ? 'Este Kajiokê só abre o admin no computador da festa.' : 'Se ele foi sorteado, está na janela do Kajiokê, no computador da festa.');
    $('#gate-form').classList.toggle('hidden', Boolean(res?.closed));
    typePin('');
  });
}
socket.on('connect', () => { $('#offline').classList.add('hidden'); hello(); });
for (const ev of ['disconnect', 'connect_error']) socket.on(ev, () => $('#offline').classList.remove('hidden'));
socket.on('admin:out', hello);
socket.on('state', (s) => {
  if (state && s.version !== state.version) return location.reload(); // o Kajiokê se atualizou
  state = s;
  render();
});
socket.on('updating', ({ version }) => toast(`Abrindo o Kajiokê ${version}. Leva até um minuto.`));
socket.on('admin:state', (a) => { admin = a; render(); });
socket.on('toast', ({ message, kind }) => toast(message, kind));

let pin = '';
let checking = false;
setHtml($('#keys'), [...'123456789', '', '0', 'x'].map((k) => (k === '' ? '<span></span>'
  : k === 'x' ? `<button class="plain" data-key="x" aria-label="Apagar">${icon('delete')}</button>` : `<button data-key="${k}">${k}</button>`)).join(''));
function typePin(value) {
  pin = value;
  $$('#dots i').forEach((dot, i) => dot.classList.toggle('on', i < pin.length));
  $('#dots').setAttribute('aria-label', `${pin.length} de 4 números`);
}
function press(key) {
  if (checking) return;
  setText('#gate-error', '');
  typePin(key === 'x' ? pin.slice(0, -1) : (pin + key).slice(0, 4));
  if (pin.length < 4) return;
  checking = true;
  socket.timeout(5000).emit('admin:enter', { pin }, (err, res) => {
    checking = false;
    typePin('');
    if (err || !res.ok) return setText('#gate-error', err ? 'O karaokê não respondeu. Tente de novo.' : res.error);
    localStorage.setItem('adminToken', res.token);
    socket.auth = { token: res.token }; // vale também se a conexão cair e voltar
    location.hash = 'festa';
    hello();
  });
}
$('#keys').addEventListener('click', (e) => { const b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
document.addEventListener('keydown', (e) => {
  if ($('#gate').classList.contains('hidden') || e.ctrlKey || e.metaKey) return;
  if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('x');
});

// ---------- Seções ----------
const byKeys = (on) => document.documentElement.classList.toggle('by-keys', on);
document.addEventListener('pointerdown', () => byKeys(false), true);
document.addEventListener('keydown', (e) => { if (/^(Tab|Arrow)/.test(e.key)) byKeys(true); }, true);

const pageNow = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'festa');
function showPage() {
  const page = pageNow();
  const [title, sub, , parent] = PAGES[page];
  $$('[data-page]').forEach((el) => el.classList.toggle('hidden', el.dataset.page !== page));
  $$('[data-nav]').forEach((nav) => setHtml(nav, Object.entries(PAGES).filter(([, p]) => p[2])
    .map(([id, [name, , ic]]) => `<a href="#${id}"${id === (parent || page) ? ' aria-current="page"' : ''}>${icon(ic)}${name}</a>`).join('')));
  setText('#title', title);
  setText('#subtitle', sub);
  $('#btn-menu').classList.toggle('hidden', Boolean(parent));
  $('#btn-back').classList.toggle('hidden', !parent);
  scrollTo(0, 0);
  if (page === 'rede') loadInfo();
}
window.addEventListener('hashchange', () => { if ($('#menu').open) $('#menu').close(); showPage(); });
$('#btn-back').addEventListener('click', () => { location.hash = PAGES[pageNow()][3]; });
$('#btn-menu').addEventListener('click', () => $('#menu').showModal());
$('#menu').addEventListener('click', (e) => { if (e.target.closest('a')) $('#menu').close(); });
$('#open-people').addEventListener('click', () => { location.hash = 'pessoas'; });
$('#open-models').addEventListener('click', () => { location.hash = 'modelos'; });

for (const dlg of $$('dialog')) {
  dlg.addEventListener('click', (e) => {
    const r = dlg.getBoundingClientRect();
    const out = e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (out || e.target.closest('[data-close]')) dlg.close();
  });
}

/**
 * Pergunta com confirmação ou texto. `run(valor)` devolve uma promessa: o painel só fecha se ela der certo, e mostra o erro se não der.
 * @param {{title: string, text?: string, ok: string, cancel: string, danger?: boolean, input?: object, run: (value: string) => Promise<void>}} o
 */
function ask(o) {
  const dlg = $('#ask');
  const input = $('#ask-input');
  setText('#ask-title', o.title);
  setText('#ask-text', o.text || '');
  setText('#ask-error', '');
  label($('#ask-ok'), o.ok);
  $('#ask-ok').className = `btn ${o.danger ? 'danger' : 'primary'}`;
  $('#ask-ok').disabled = false;
  setText('#ask-cancel', o.cancel);
  input.classList.toggle('hidden', !o.input);
  Object.assign(input, { value: '', inputMode: 'text', maxLength: 60, placeholder: '', ...o.input });
  $('#ask-form').onsubmit = async (e) => {
    e.preventDefault();
    $('#ask-ok').disabled = true;
    setText('#ask-error', '');
    try { await o.run(input.value.trim()); dlg.close(); } catch (err) { setText('#ask-error', err.message); }
    $('#ask-ok').disabled = false;
  };
  dlg.showModal();
  (o.input ? input : $('#ask-cancel')).focus();
}
/** Pedido em promessa, para o painel de pergunta. */
const request = (event, payload, ms = 5000) => new Promise((resolve, reject) => {
  socket.timeout(ms).emit(event, payload, (err, res) => {
    if (err) reject(new Error('O karaokê não respondeu. Tente de novo.'));
    else if (!res.ok) reject(new Error(res.error));
    else resolve(res);
  });
});

// ---------- Controles comuns ----------
const near = (list, v, by) => (by > 0 ? list.find((n) => n > v) ?? v : [...list].reverse().find((n) => n < v) ?? v);
const STEPS = {
  // "Sem limite" vem antes do 0: são coisas opostas, e cada uma tem o próprio nome.
  limit: { get: (s) => s.limit, text: (v) => (v === null ? 'Sem limite' : String(v)), next: (v, by) => (v === null ? (by > 0 ? 0 : null) : v + by < 0 ? null : Math.min(LIMIT_MAX, v + by)) },
  countdown: { get: (s) => s.countdown, text: (v) => `${v} s`, next: (v, by) => near(COUNTDOWNS, v, by) },
  maxGb: { get: (s) => s.maxGb, text: (v) => `${v} GB`, next: (v, by) => near(SPACES, v, by) },
};
const LYRICS_SWITCH = { byWord: 1, shadow: 1 };

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !admin || !state) return;
  const { switch: sw, step, by, panel, position, away } = b.dataset;
  if (sw === 'showLyrics') send('admin:lyrics', { show: !state.player.showLyrics });
  else if (LYRICS_SWITCH[sw]) send('lyrics:style', { [sw]: !state.player.lyricsStyle[sw] });
  else if (sw) set({ [sw]: !admin.settings[sw] });
  else if (step === 'size') send('lyrics:style', { size: Number(by) / 10 });
  else if (step) set({ [step]: STEPS[step].next(admin.settings[step], Number(by)) });
  else if (b.dataset.value) set({ [b.closest('[data-choice]').dataset.choice]: b.dataset.value });
  else if (panel) send('queuePanel:set', { mode: panel });
  else if (position) send('lyrics:style', { position });
  else if (away !== undefined) send('singer:away', { singer: away, away: !isAway(state, away) });
});

let slider = null; // volume que está sob o dedo
function paintSlider(kind, value) {
  const input = $(`#mix-${kind}`);
  input.value = value;
  input.style.setProperty('--p', `${value}%`);
  setText(`#mix-${kind}-val`, `${value}%`);
}
$$('input[data-mix]').forEach((input) => {
  const kind = input.dataset.mix;
  input.addEventListener('input', () => { slider = kind; paintSlider(kind, Number(input.value)); });
  input.addEventListener('change', () => { slider = null; set({ mix: { [kind]: Number(input.value) / 100 } }); });
  // O dedo que rola a tela pode começar em cima do volume: aí nada muda.
  for (const ev of ['pointercancel', 'blur']) input.addEventListener(ev, () => { slider = null; render(); });
});

$('#new-party').addEventListener('click', () => {
  const { queue, history, player } = state;
  const what = [queue.length && `${plural(queue.length, 'música', 'músicas')} da fila`, history.length && `${plural(history.length, 'que já tocou', 'que já tocaram')}`].filter(Boolean);
  const gone = what.length ? `Somem para todo mundo: ${what.join(' e ')}. ` : 'A fila já está vazia. ';
  ask({
    title: 'Começar festa nova?', danger: true, ok: 'Esvaziar e começar', cancel: 'Continuar esta festa',
    text: `${gone}${player.current ? 'A música que está tocando para. ' : ''}Não dá para desfazer.`,
    run: () => request('admin:newParty').then(() => toast('Festa nova. A fila está vazia.')),
  });
});
$('#clear-stems').addEventListener('click', () => ask({
  title: 'Apagar músicas preparadas?', text: 'As da fila e a que está tocando ficam. As outras são preparadas de novo se alguém pedir.',
  danger: true, ok: 'Apagar', cancel: 'Cancelar', run: () => request('admin:clearStems').then(() => toast('Músicas preparadas apagadas')),
}));
$('#change-pin').addEventListener('click', () => ask({
  title: 'Trocar PIN', text: 'Escolha 4 números. Não use a senha do banco nem a do celular. Os celulares que já entraram precisam digitar o novo.',
  ok: 'Salvar PIN', cancel: 'Cancelar', input: { inputMode: 'numeric', maxLength: 4, placeholder: '4 números' },
  run: (value) => request('admin:pin', { pin: value }).then(() => toast('PIN trocado')),
}));
$('#rename').addEventListener('click', () => ask({
  title: 'Trocar endereço', text: 'Letras, números e hífen. Quem estiver usando o endereço antigo precisa abrir o novo.',
  ok: 'Salvar', cancel: 'Cancelar', input: { value: String(info?.name || '').replace(/\.local$/, '') },
  run: (name) => request('address:rename', { name }, 8000).then(loadInfo),
}));
$('#check-update').addEventListener('click', () => send('admin:checkUpdate'));
$('#do-update').addEventListener('click', () => {
  const { version } = admin.update.latest;
  ask({
    title: `Atualizar para a ${version}?`, ok: 'Atualizar', cancel: 'Agora não',
    text: `O download é feito com a festa andando. Depois o Kajiokê fecha e abre de novo em até um minuto.${state.player.current ? ' A música que estiver tocando começa de novo.' : ''}`,
    run: () => request('admin:update'),
  });
});
$('#models').addEventListener('change', (e) => set({ model: e.target.value }));

async function loadInfo() {
  try { info = await (await fetch('/api/info')).json(); } catch { return; }
  render();
}

// ---------- Desenho ----------
function setSwitch(key, on) { $(`[data-switch="${key}"]`).setAttribute('aria-checked', String(Boolean(on))); }
function setRadio(sel, attr, value) { $$(sel).forEach((b) => { b.setAttribute('aria-checked', String(b.dataset[attr] === value)); }); }

function render() {
  if (!state || !admin) return;
  const { settings, locked } = admin;
  for (const key of ['rotate', 'openTv', 'autoCaptions', 'hideKaraoke', 'phoneAdmin', 'autoUpdate']) setSwitch(key, settings[key]);
  for (const [key, s] of Object.entries(STEPS)) {
    const v = settings[key];
    setText(`#v-${key}`, s.text(v));
    $(`#v-${key}`).classList.toggle('text', v === null);
    $$(`[data-step="${key}"]`).forEach((b) => { b.disabled = Boolean(locked[key]) || s.next(v, Number(b.dataset.by)) === v; });
  }
  $$('[data-choice]').forEach((g) => g.querySelectorAll('button').forEach((b) => {
    const on = settings[g.dataset.choice] === b.dataset.value;
    b.setAttribute('aria-checked', String(on));
    b.setAttribute('aria-selected', String(on)); // a cor do escolhido vem daqui, em phone.css
  }));
  for (const [key, by] of Object.entries(locked)) {
    setText(`#d-${key}`, `Definido por ${by} neste computador.`);
    const sw = $(`[data-switch="${key}"]`);
    if (sw) sw.disabled = true;
  }
  renderParty();
  renderScreen();
  renderSound();
  renderAccess();
  renderVersion();
  const foot = `${admin.tvs ? 'TV aberta' : 'TV fechada'}\n${plural(admin.phones, 'celular conectado', 'celulares conectados')}\nVersão ${admin.version}`;
  $$('[data-foot]').forEach((el) => { if (el.textContent !== foot) el.textContent = foot; });
}

function renderParty() {
  const { queue, history, player } = state;
  const facts = [['Na fila', queue.length], ['Tempo de fila', queue.length || player.current ? minutesLabel(queueEnd(state, player.position)) : '0 min'], ['Já tocaram', history.length], ['Celulares', admin.phones]];
  $$('[data-now]').forEach((el) => setHtml(el, `<h2>Agora na festa</h2><dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`));

  const people = [];
  const eta = etaList(state, player.position);
  queue.forEach((item, i) => {
    let p = people.find((x) => sameSinger(x.singer, item.singer));
    if (!p) people.push(p = { singer: item.singer, n: 0, eta: eta[i], away: isAway(state, item.singer) });
    p.n += 1;
  });
  for (const { singer } of state.away || []) if (!people.some((x) => sameSinger(x.singer, singer))) people.push({ singer, n: 0, away: true });
  const html = people.map((p) => {
    const songs = plural(p.n, 'música', 'músicas');
    const when = p.eta < 60 ? 'canta em seguida' : `canta em ${minutesLabel(p.eta ?? 0)}`;
    return `<li class="${p.away ? 'is-away' : ''}"><span class="row-text"><b>${esc(p.singer)}</b><small>${songs}, ${p.away ? 'ausente' : when}</small></span>
      <button class="btn" data-away="${esc(p.singer)}" aria-label="${p.away ? 'Voltar' : 'Marcar ausente'}: ${esc(p.singer)}">${p.away ? 'Voltar' : 'Ausente'}</button></li>`;
  }).join('') || '<li class="note">Ninguém na fila.</li>';
  $$('[data-people]').forEach((el) => setHtml(el, html));
  const away = people.filter((p) => p.away).length;
  setText('#people-count', people.length ? `${plural(people.length, 'pessoa', 'pessoas')}${away ? `, ${plural(away, 'ausente', 'ausentes')}` : ''}` : 'Ninguém na fila');
}

function renderScreen() {
  const { settings } = admin;
  const { lyricsStyle: style, showLyrics } = state.player;
  setRadio('[data-panel]', 'panel', settings.panel);
  setRadio('[data-position]', 'position', style.position);
  setSwitch('showLyrics', showLyrics);
  setSwitch('byWord', style.byWord);
  setSwitch('shadow', style.shadow);
  setText('#v-size', K.pct(style.size));
  $('[data-step="size"][data-by="-1"]').disabled = style.size <= 0.6;
  $('[data-step="size"][data-by="1"]').disabled = style.size >= 1.8;
  setText('#extension-text', admin.tvExtension ? 'A extensão está ligada e esconde as sugestões.'
    : admin.tvs ? 'Aparecem por alguns segundos. A extensão do Kajiokê esconde.' : 'Abra a TV para saber se a extensão está ligada.');
  $('#extension-link').classList.toggle('hidden', Boolean(admin.tvExtension) || !admin.local);

  const panel = settings.panel === 'hidden' ? '<div class="next">Próxima: <b>Ana</b></div>'
    : `<div class="q ${settings.panel === 'auto' ? 'short' : ''}"><b>Fila</b><span><em>Ana</em>em 3 min</span><span><em>Beto</em>em 7 min</span></div>`;
  const first = `<span class="painted" style="--p:${style.byWord ? 55 : 100}%">A linha que se canta agora</span>`;
  const lyrics = showLyrics ? `${style.shadow ? '<div class="dim"></div>' : ''}<div class="ly" style="--size:${style.size}">${first}<small>e a que vem depois</small></div>` : '';
  for (const id of ['#preview-tv', '#preview-lyrics']) {
    $(id).className = `tvp ${style.position} ${settings.panel === 'pinned' ? 'has-panel' : ''}`;
    setHtml($(id), lyrics + panel);
  }
}

const minutes = (s) => (s < 55 ? `cerca de ${Math.max(10, Math.round(s / 10) * 10)} s` : `cerca de ${Math.round(s / 60)} min`);
const size = (mb) => (mb >= 1000 ? `${(mb / 1000).toFixed(1).replace('.', ',')} GB` : `${Math.round(mb)} MB`);
function modelInfo(m, stems) {
  const time = m.seconds ? `${minutes(m.seconds)} por música neste computador` : 'tempo ainda não medido neste computador';
  if (m.download?.status === 'loading') return `Baixando, ${Math.round(m.download.progress)}%${stems.using !== m.id ? `. Até lá, vale o ${MODELS[stems.using][0]}` : ''}`;
  if (m.download) return 'Não deu para baixar. Confira a internet e escolha de novo.';
  return `${time[0].toUpperCase()}${time.slice(1)}${m.here ? '' : `. Baixa ${size(m.mb)}`}`;
}
function renderSound() {
  const { settings, stems, local } = admin;
  for (const kind of ['vocals', 'band', 'original']) if (slider !== kind) paintSlider(kind, Math.round(settings.mix[kind] * 100));
  $('#no-stems').classList.toggle('hidden', stems.enabled);
  for (const id of ['#stems-card', '#mix-stems']) $(id).classList.toggle('hidden', !stems.enabled);
  $('#space-card').classList.toggle('hidden', !stems.enabled && !stems.usedBytes);
  const band = $('[data-choice="sound"] [data-value="band"]');
  band.disabled = !stems.enabled;
  if (!stems.enabled) for (const b of $$('[data-choice="sound"] button')) { b.setAttribute('aria-checked', String(b !== band)); b.setAttribute('aria-selected', String(b !== band)); }
  setText('#no-stems-text', stems.reason || 'Falta instalar o que separa a voz da banda.');

  const usedMb = stems.usedBytes / 1e6;
  $('#usage-bar').style.width = `${Math.min(100, usedMb / (settings.maxGb * 10.24)).toFixed(1)}%`;
  setText('#usage-text', `${size(usedMb)} de ${settings.maxGb} GB em uso`);
  $('#clear-stems').disabled = !stems.usedBytes;

  const chosen = stems.models.find((m) => m.id === stems.chosen);
  setText('#model-name', chosen ? MODELS[chosen.id][0] : 'Conferindo este computador…');
  setText('#model-info', chosen ? modelInfo(chosen, stems) : '');
  $('#open-models').disabled = !chosen;
  $('#old-stems').classList.toggle('hidden', !chosen || stems.models.some((m) => m.id === 'choir'));
  $('#cpu-warning').classList.toggle('hidden', stems.device !== 'cpu');
  setHtml($('#models'), stems.models.map((m) => `
    <label><input type="radio" name="model" value="${m.id}"><span class="row-text"><b>${MODELS[m.id][0]}${m.id === stems.default ? ' (padrão)' : ''}</b><small>${MODELS[m.id][1]}</small><small>${esc(modelInfo(m, stems))}</small></span><i class="dot">${icon('check')}</i></label>`).join(''));
  for (const input of $$('#models input')) input.checked = input.value === stems.chosen;
  const system = { darwin: 'Mac', win32: 'Windows', linux: 'Linux' }[admin.platform] || admin.platform;
  setText('#computer', `${system}, ${{ mps: 'separando com a placa de vídeo da Apple', cuda: 'separando com a placa NVIDIA', cpu: 'separando só com o processador' }[stems.device] || 'conferindo a placa de vídeo'}.${local ? '' : ' É o computador da festa, e não este celular.'}`);
}

function renderVersion() {
  const { update: u, local, settings, locked } = admin;
  const busy = u.status !== 'idle';
  setText('#version', `Kajiokê ${admin.version}`);
  setText('#update-text', { checking: 'Procurando…', downloading: `Baixando a ${u.latest?.version}: ${u.progress}%`, installing: 'Trocando a versão…' }[u.status]
    || u.error || (u.latest ? `A versão ${u.latest.version} está disponível.${u.blocked ? ` ${u.blocked}` : ''}` : u.checked ? 'Você está na última versão.' : 'Ainda não procurei uma versão nova.'));
  $('#check-update').classList.toggle('hidden', !local || Boolean(u.latest));
  $('#check-update').disabled = busy;
  $('#update-notes').classList.toggle('hidden', !u.latest);
  if (u.latest) $('#update-notes').href = u.latest.notes;
  label($('#do-update'), u.error && u.latest ? 'Tentar de novo' : 'Atualizar');
  $('#do-update').classList.toggle('hidden', !u.latest || Boolean(u.blocked) || busy);
  $('#update-bar').classList.toggle('hidden', u.status !== 'downloading');
  $('#update-bar i').style.width = `${u.progress}%`;
  $('[data-switch="autoUpdate"]').disabled = !local || Boolean(locked.autoUpdate);
  $('[data-switch="autoUpdate"]').setAttribute('aria-checked', String(settings.autoUpdate));
}

function renderAccess() {
  const { local, drawnPin, settings } = admin;
  $('[data-switch="phoneAdmin"]').disabled = !local;
  $('#pin-row').classList.toggle('hidden', !local);
  $('#local-only').classList.toggle('hidden', local);
  setText('#pin-title', drawnPin ? `PIN sorteado: ${drawnPin}` : 'PIN definido por você');
  setText('#pin-text', drawnPin ? 'Muda a cada vez que o Kajiokê abre. Defina um para ele não mudar.' : 'Vale até você trocar. Se esqueceu, é só definir outro.');
  $('#change-pin').disabled = !settings.phoneAdmin;
  if (!info) return;
  $('#rename').classList.toggle('hidden', !info.canRename);
  setText('#address', (info.friendlyUrl || info.urls[0]).replace(/^https?:\/\//, ''));
  setText('#address-ip', info.nameError?.replace(' no ✎', '') || (info.friendlyUrl ? `Se não abrir, use ${info.urls[0].replace(/^https?:\/\//, '')}` : ''));
  const warning = info.warnings?.[0] || '';
  $('#net-ok').classList.toggle('hidden', Boolean(warning));
  $('#net-warning').classList.toggle('hidden', !warning);
  setText('#net-warning-text', warning);
  if ($('#qr').src !== info.qr) $('#qr').src = info.qr;
}

showPage();
