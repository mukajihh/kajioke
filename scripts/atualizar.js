#!/usr/bin/env node
// Troca de versão no Windows (spec 025). Roda de uma cópia fora do app, em outra janela: ver startRunner em src/updater.js.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPlan } from '../src/updater.js';

process.title = 'Kajiokê';
runPlan(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')).catch((err) => {
  console.error(`\n❌ Não deu para atualizar: ${err.message}. Abra o Kajiokê de novo pelo atalho.\n`);
  setTimeout(() => process.exit(1), 60000);
});
