// Guia a ativação da extensão opcional (spec 020) e percebe quando ela ficou ativa.
import { browserOf, extensionActive } from '/browser.js';

const $ = (s) => document.querySelector(s);
const show = (s, on = true) => $(s).classList.toggle('hidden', !on);
const browser = browserOf(navigator.userAgent, { brave: Boolean(navigator.brave) });

$('#page-url').textContent = location.href;
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-copy-from]');
  if (!btn) return;
  const code = document.getElementById(btn.dataset.copyFrom);
  try {
    await navigator.clipboard.writeText(code.textContent);
    btn.lastElementChild.textContent = 'Copiado';
    setTimeout(() => { btn.lastElementChild.textContent = 'Copiar'; }, 2500);
  } catch {
    getSelection().selectAllChildren(code); // sem permissão: deixa selecionado para Ctrl+C
  }
});

for (const btn of document.querySelectorAll('[data-open]')) btn.addEventListener('click', async () => {
  const note = btn.nextElementSibling;
  try {
    const res = await fetch('/api/extensao/abrir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ browser: browser?.id }) });
    if (!res.ok) throw new Error();
    note.textContent = (await res.json()).page
      ? 'A pasta e a página de extensões foram abertas. Se a página não apareceu neste navegador, siga o passo 2.'
      : 'A pasta foi aberta. Deixe a janela dela ao lado do navegador.';
  } catch {
    note.textContent = 'Não consegui abrir a pasta. Use o caminho que aparece nesta página.';
  }
});

async function start() {
  if (await extensionActive(browser)) return done();
  if (!browser) return show('#other');
  const info = await (await fetch('/api/extensao')).json();
  if (!info.local) return show('#remote');
  if (browser.id === 'safari') {
    $('#css').textContent = `${info.dir}/safari.css`;
    show('#safari');
    $('#waiting').textContent = 'Esta página avisa sozinha quando funcionar. Se nada mudar em alguns segundos, recarregue.';
  } else {
    show('#steps');
  }
  $('#dir').textContent = info.dir;
  $('#ext-url').textContent = browser.extensionsUrl;
  $('#dev-where').textContent = browser.id === 'edge'
    ? 'No Edge, o botão fica na coluna da esquerda da página de extensões.'
    : 'O botão fica no alto da página de extensões, à direita.';
  show('#waiting');
  const timer = setInterval(async () => {
    if (await extensionActive(browser)) { clearInterval(timer); done(); }
  }, 1500);
}

function done() {
  for (const s of ['#steps', '#safari', '#waiting', '#later']) show(s, false);
  show('#done');
  scrollTo(0, 0);
}

start();
