#!/usr/bin/env node
// Atalho "Esconder os cards do YouTube" (spec 020): copia a extensão para a pasta do usuário e
// mostra como ativá-la. O Chrome não deixa um instalador ativar extensão de fora da loja.
//   --app: espera um Enter no fim, para a janela não sumir.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extensionDir, installSteps, openCommands } from '../src/extension.js';
import { appHome } from '../src/paths.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = process.argv.includes('--app');
if (app) process.env.KARAOKE_PACKAGED ??= '1';

const src = path.join(ROOT, 'extensao');
const home = appHome(ROOT);
// No projeto, a própria pasta serve; no app instalado, usa uma cópia.
const dir = extensionDir(home);
if (dir !== src) fs.cpSync(src, dir, { recursive: true });

console.log('\n🎤 Esconder os cards do YouTube na TV (opcional)\n');
installSteps(dir).forEach((s, i) => console.log(`${i + 1}. ${s}`));
console.log('\nFaça isso uma vez, no computador ligado na TV. Vale para o Chrome; no Edge, use edge://extensions.\n');

if (process.env.KARAOKE_ABRIR !== '0') {
  for (const [cmd, args] of openCommands(process.platform, dir)) {
    const p = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    p.on('error', () => {}); // sem o Chrome no lugar padrão: os passos acima bastam
    p.unref();
  }
}
if (app) {
  console.log('Pressione Enter para fechar esta janela.');
  process.stdin.resume();
  process.stdin.once('data', () => process.exit(0));
}
