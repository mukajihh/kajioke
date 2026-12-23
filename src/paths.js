// Onde ficam os dados do karaokê (spec 008). Lógica pura: recebe plataforma e ambiente.
import path from 'node:path';
import os from 'node:os';

// Nome antigo do app, mantido de propósito: trocar a pasta faria a fila, o histórico e as faixas sumirem (spec 017).
export const APP_NAME = 'Karaoke Central';

/** Pasta de dados do usuário em cada sistema. */
export function userDataDir(platform = process.platform, env = process.env, home = os.homedir()) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  if (platform === 'win32') return p.join(env.APPDATA || p.join(home, 'AppData', 'Roaming'), APP_NAME);
  if (platform === 'darwin') return p.join(home, 'Library', 'Application Support', APP_NAME);
  return p.join(env.XDG_DATA_HOME || p.join(home, '.local', 'share'), 'karaoke-central');
}

/**
 * Pasta base dos dados (data/ e .separador/): KARAOKE_HOME; senão a do usuário quando empacotado;
 * senão a pasta do projeto (desenvolvimento, como sempre foi).
 */
export function appHome(root, env = process.env, platform = process.platform) {
  if (env.KARAOKE_HOME) return path.resolve(env.KARAOKE_HOME);
  if (env.KARAOKE_PACKAGED === '1') return userDataDir(platform, env);
  return root;
}
