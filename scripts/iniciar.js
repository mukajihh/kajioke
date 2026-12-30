#!/usr/bin/env node
// Iniciador do app instalado (spec 008): é o que os atalhos do Windows, macOS e Linux chamam.
// - Dados na pasta do usuário (KARAOKE_PACKAGED=1, ver src/paths.js).
// - Se o karaokê já está aberto, só abre a TV no navegador.
// - Senão sobe o servidor e abre a TV quando ele responder (KARAOKE_ABRIR_TV=0 desliga).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlFor } from '../src/network.js';
import { refreshExtension } from '../src/extension.js';
import { appHome } from '../src/paths.js';
import { findRunning, portsToTry } from '../src/port.js';
import { Settings } from '../src/settings.js';

const PORTS = portsToTry();
// --extensao: abre o passo a passo da extensão opcional (spec 020), que leva à TV no fim.
const PAGE = process.argv.includes('--extensao') ? 'extensao' : 'tv';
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
  setTimeout(() => process.exit(1), 60000);
});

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

  await import('../src/server.js');
  // O admin pode desligar a abertura da TV (spec 024); a página da extensão foi pedida, então abre sempre.
  const data = process.env.KARAOKE_DATA ? path.dirname(process.env.KARAOKE_DATA) : path.join(appHome(root), 'data');
  if (!open || (PAGE === 'tv' && !new Settings({ file: path.join(data, 'config.json') }).all.openTv)) return;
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
  setTimeout(() => process.exit(1), 60000);
});
