#!/usr/bin/env node
// Iniciador do app instalado (spec 008): é o que os atalhos do Windows, macOS e Linux chamam.
// - Dados na pasta do usuário (KARAOKE_PACKAGED=1, ver src/paths.js).
// - Se o karaokê já está aberto nesta porta, só abre a TV no navegador.
// - Senão sobe o servidor e abre a TV quando ele responder (KARAOKE_ABRIR_TV=0 desliga).
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PORT) || 3000;
const TV_URL = `http://localhost:${PORT}/tv`;

async function isRunning() {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/api/info`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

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

// Erro fatal (ex.: porta ocupada por outro programa): mostra e segura a janela para dar tempo de ler.
process.on('uncaughtException', (err) => {
  const why = err.code === 'EADDRINUSE' ? `a porta ${PORT} já está em uso por outro programa` : err.message;
  console.error(`\n❌ O karaokê parou: ${why}\n`);
  setTimeout(() => process.exit(1), 60000);
});

async function main() {
  process.env.KARAOKE_PACKAGED ??= '1';
  if (process.platform === 'win32') process.title = 'Karaokê Central';
  const open = process.env.KARAOKE_ABRIR_TV !== '0';

  if (await isRunning()) {
    console.log(`O Karaokê Central já está aberto. Abrindo a TV: ${TV_URL}`);
    if (open) openBrowser(TV_URL);
    setTimeout(() => process.exit(0), 1500);
    return;
  }

  await import('../src/server.js');
  if (!open) return;
  for (let i = 0; i < 40; i++) {
    if (await isRunning()) { openBrowser(TV_URL); break; }
    await new Promise((r) => setTimeout(r, 250));
  }
  console.log('Para encerrar o karaokê, feche esta janela.\n');
}

main().catch((err) => {
  console.error(`\n❌ Não consegui iniciar: ${err.message}\n`);
  // Deixa a janela aberta para a pessoa conseguir ler o erro.
  setTimeout(() => process.exit(1), 60000);
});
