#!/usr/bin/env node
// Atalho "Instalar separação de voz" do app instalado (spec 008): roda o instalador da spec 007
// com a pasta do usuário e espera um Enter no fim para a janela não sumir.
process.env.KARAOKE_PACKAGED ??= '1';
await import('./instalar-separacao.js');
console.log('Pressione Enter para fechar esta janela.');
process.stdin.resume();
process.stdin.once('data', () => process.exit(process.exitCode || 0));
