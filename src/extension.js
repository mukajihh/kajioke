// Extensão opcional que esconde os cards do fim do vídeo (spec 020).
import fs from 'node:fs';
import path from 'node:path';

export const EXTENSIONS_PAGE = 'chrome://extensions';

/** Onde fica a cópia que o Chrome carrega: fora do app, para continuar no lugar quando ele é atualizado. */
export function extensionDir(home) {
  return path.join(home, 'extensao');
}

/** Atualiza a cópia de quem já instalou; não cria nada para os outros. O Chrome a relê ao reabrir. */
export function refreshExtension(src, home) {
  const dir = extensionDir(home);
  if (dir === src || !fs.existsSync(path.join(dir, 'manifest.json'))) return false;
  fs.cpSync(src, dir, { recursive: true });
  return true;
}

/** Comandos que abrem a página de extensões e a pasta copiada em cada sistema: [comando, argumentos]. */
export function openCommands(platform, dir) {
  if (platform === 'win32') {
    return [['cmd', ['/c', 'start', '', 'chrome', EXTENSIONS_PAGE]], ['explorer', [`/select,${dir}`]]];
  }
  if (platform === 'darwin') return [['open', ['-a', 'Google Chrome', EXTENSIONS_PAGE]], ['open', ['-R', dir]]];
  return [['google-chrome', [EXTENSIONS_PAGE]], ['xdg-open', [path.dirname(dir)]]];
}

/** Passo a passo mostrado no terminal. */
export function installSteps(dir) {
  return [
    `No Chrome, abra ${EXTENSIONS_PAGE} (se a página não abriu sozinha, digite o endereço).`,
    'Ligue "Modo do desenvolvedor", no canto superior direito.',
    `Arraste a pasta "extensao" para essa página ou clique em "Carregar sem compactação" e escolha:\n   ${dir}`,
    'Recarregue a página da TV.',
  ];
}
