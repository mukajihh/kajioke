#!/usr/bin/env node
// Iniciador do app instalado (spec 008): é o que os atalhos do Windows, macOS e Linux chamam.
// - Dados na pasta do usuário (KARAOKE_PACKAGED=1, ver src/paths.js).
// - Se o karaokê já está aberto, só abre a TV no navegador.
// - Senão procura uma versão nova (spec 025, KARAOKE_ATUALIZAR=0 desliga), sobe o servidor e abre a TV quando ele responder (KARAOKE_ABRIR_TV=0 desliga).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlFor } from '../src/network.js';
import { refreshExtension } from '../src/extension.js';
import { appHome } from '../src/paths.js';
import { findRunning, portsToTry } from '../src/port.js';
import { Settings } from '../src/settings.js';
import { handoff, sharedUpdater } from '../src/updater.js';

const PORTS = portsToTry();
// --extensao: abre o passo a passo da extensão opcional (spec 020), que leva à TV no fim.
const PAGE = process.argv.includes('--extensao') ? 'extensao' : 'tv';
const note = handoff(); // aberto por uma troca de versão?
const DOWNLOAD_MS = 2 * 60 * 1000; // depois disso, a TV abre e o download continua por trás
const tvUrl = (port) => `${urlFor('localhost', port)}/${PAGE}`;

/** Abre uma URL no navegador padrão. */
export function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]]
    : process.platform === 'darwin' ? ['open', [url]]
    : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {
    console.log(`Abra no navegador: ${url}`);
  }
}

// Erro fatal: mostra e segura a janela para dar tempo de ler.
process.on('uncaughtException', (err) => {
  console.error(`\n❌ O karaokê parou: ${err.message}\n`);
  setTimeout(() => process.exit(1), holdMs());
});
/** Logo depois de uma troca, sai na hora: a versão anterior está esperando para voltar. */
const holdMs = () => (note && !note.failed ? 0 : 60000);

/** Procura uma versão nova e, se der, troca antes de abrir a TV. Qualquer falha só deixa a versão atual abrir. */
async function update(updater) {
  if (!(await updater.check())) return;
  const { version } = updater.latest;
  const blocked = updater.blocked();
  if (blocked) return console.log(`Há uma versão nova, a ${version}. ${blocked}`);
  if (!updater.lock()) return console.log('O Kajiokê já está se atualizando em outra janela.');
  try {
    let shown = -1;
    updater.onChange = () => {
      const step = Math.floor(updater.progress / 10) * 10;
      if (updater.status === 'downloading' && step !== shown) { shown = step; console.log(`Baixando o Kajiokê ${version}: ${step}%`); }
    };
    const file = updater.download();
    file.catch(() => {});
    const late = new Promise((r) => { setTimeout(r, DOWNLOAD_MS).unref(); });
    const ready = await Promise.race([file, late]);
    updater.onChange = () => {};
    if (!ready) { file.catch(() => {}).finally(() => updater.unlock()); return console.log('A internet está lenta. A versão nova fica para a próxima vez que você abrir.'); }
    await updater.install(ready, { args: process.argv.slice(2) });
  } catch (err) {
    updater.onChange = () => {};
    updater.unlock();
    updater.status = 'idle';
    console.log(`${err.message} Abrindo a versão ${updater.current}.`);
  }
}

async function main() {
  process.env.KARAOKE_PACKAGED ??= '1';
  if (process.platform === 'win32') process.title = 'Kajiokê';
  const open = process.env.KARAOKE_ABRIR_TV !== '0';
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

  const running = await findRunning(PORTS);
  if (running) {
    console.log(`O Kajiokê já está aberto. Abrindo: ${tvUrl(running)}`);
    if (open) openBrowser(tvUrl(running));
    setTimeout(() => process.exit(0), 1500);
    return;
  }

  try {
    refreshExtension(path.join(root, 'extensao'), appHome(root));
  } catch { /* a extensão é opcional: o karaokê abre do mesmo jeito */ }

  const data = process.env.KARAOKE_DATA ? path.dirname(process.env.KARAOKE_DATA) : path.join(appHome(root), 'data');
  const settings = new Settings({ file: path.join(data, 'config.json'), env: process.env }).all;
  const updater = sharedUpdater({ root, home: appHome(root) });
  if (note?.failed) console.log(`Não deu para passar para o Kajiokê ${note.to}. Você continua na versão ${updater.current}.`);
  else if (!note && settings.autoUpdate) await update(updater);

  await import('../src/server.js');
  if (note && !note.failed) console.log(`Kajiokê atualizado para a versão ${updater.current}. O que mudou: ${note.notes}`);
  if (!note) updater.cleanup(); // depois de uma troca, quem apaga é o processo que a fez
  // O admin pode desligar a abertura da TV (spec 024); a página da extensão foi pedida, então abre sempre.
  // Atualizado pelo admin: a TV já está aberta e se reconecta sozinha.
  if (!open || note?.byAdmin || (PAGE === 'tv' && !settings.openTv)) return;
  for (let i = 0; i < 40; i++) {
    const port = await findRunning(PORTS);
    if (port) { openBrowser(tvUrl(port)); break; }
    await new Promise((r) => setTimeout(r, 250));
  }
  console.log('Para encerrar o karaokê, feche esta janela.\n');
}

main().catch((err) => {
  console.error(`\n❌ Não consegui iniciar: ${err.message}\n`);
  // Deixa a janela aberta para a pessoa conseguir ler o erro.
  setTimeout(() => process.exit(1), holdMs());
});
