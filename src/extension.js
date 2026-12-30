// Extensão opcional que esconde os cards do fim do vídeo (spec 020): cópia e abertura da pasta.
import fs from 'node:fs';
import path from 'node:path';

/** Onde fica a cópia que o navegador carrega: fora do app, para continuar no lugar quando ele é atualizado. */
export function extensionDir(home) {
  return path.join(home, 'extensao');
}

/** Copia a extensão para a pasta do usuário e devolve o caminho. No projeto, a própria pasta serve. */
export function copyExtension(src, home) {
  const dir = extensionDir(home);
  if (dir !== src) fs.cpSync(src, dir, { recursive: true });
  return dir;
}

/** Atualiza a cópia de quem já instalou; não cria nada para os outros. O navegador a relê ao reabrir. */
export function refreshExtension(src, home) {
  if (!fs.existsSync(path.join(extensionDir(home), 'manifest.json'))) return false;
  copyExtension(src, home);
  return true;
}

const MAC_APPS = { chrome: 'Google Chrome', edge: 'Microsoft Edge', brave: 'Brave Browser', opera: 'Opera', vivaldi: 'Vivaldi' };

/**
 * Comandos para a ativação: mostrar a pasta copiada e, no macOS, abrir a página de extensões.
 * No Windows e no Linux, os navegadores Chromium ignoram endereços internos vindos de fora: a pessoa cola o endereço.
 */
export function openCommands(platform, dir, browser) {
  if (platform === 'win32') return [['explorer', [`/select,${dir}`]]];
  if (platform !== 'darwin') return [['xdg-open', [path.dirname(dir)]]];
  if (browser === 'safari') return [['open', ['-R', path.join(dir, 'safari.css')]]];
  const app = Object.hasOwn(MAC_APPS, browser) ? MAC_APPS[browser] : null;
  return [...(app ? [['open', ['-a', app, 'chrome://extensions']]] : []), ['open', ['-R', dir]]];
}
