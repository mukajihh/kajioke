// Atualização automática (spec 025): qual versão é mais nova, qual arquivo serve aqui e onde o app está instalado. Puro.
import path from 'node:path';

const REPO = 'mukajihh/kajioke';
export const FEED = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOADS = `https://github.com/${REPO}/releases/download/`;

const parts = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? ''))?.slice(1).map(Number) || null;

/** A versão `a` é mais nova que `b`? Versão de teste (1.4.0-rc.1) ou estranha nunca é. */
export function isNewer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

/** Nome do pacote de cada sistema, como scripts/empacotar.js gera; null = sistema sem pacote. */
export function packageName(version, platform, arch) {
  if (!['x64', 'arm64'].includes(arch)) return null;
  // No Windows ARM, o pacote x64 roda por emulação.
  if (platform === 'win32') return `Kajioke-Setup-${version}-x64.exe`;
  if (platform === 'darwin') return `Kajioke-${version}-mac-${arch}.zip`;
  return platform === 'linux' ? `Kajioke-${version}-linux-${arch}.tar.gz` : null;
}

/**
 * Versão nova que serve neste computador, ou null.
 * @param {object} release resposta do GitHub
 * @param {{current: string, platform: string, arch: string, refused?: string[], downloads?: string}} o
 * @returns {{version: string, notes: string, name: string, url: string, size: number, sha256: string}|null}
 */
export function pickUpdate(release, { current, platform, arch, refused = [], downloads = DOWNLOADS }) {
  const version = String(release?.tag_name || '').replace(/^v/, '');
  if (release?.draft || release?.prerelease || !isNewer(version, current) || refused.includes(version)) return null;
  const name = packageName(version, platform, arch);
  const asset = (release.assets || []).find((a) => name && a?.name === name);
  const sha256 = /^sha256:([0-9a-f]{64})$/i.exec(asset?.digest || '')?.[1].toLowerCase();
  // Publicação ainda sem o arquivo deste sistema, sem resumo ou com endereço de outro lugar: não serve.
  if (!sha256 || !String(asset.browser_download_url).startsWith(downloads)) return null;
  return { version, notes: `https://github.com/${REPO}/releases/tag/v${version}`, name, url: asset.browser_download_url, size: Number(asset.size) || 0, sha256 };
}

/**
 * Onde o app instalado está: `base` é a pasta trocada inteira, com `node` dentro dela.
 * null = rodando pelo código, e aí nada é trocado.
 */
export function installLayout(root, execPath, platform) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  const node = p.join(root, '..', 'node', ...(platform === 'win32' ? ['node.exe'] : ['bin', 'node']));
  const same = platform === 'win32' ? node.toLowerCase() === execPath.toLowerCase() : node === execPath;
  if (!same) return null;
  const inside = p.dirname(root); // tem node/ e app/
  const base = platform === 'darwin' ? p.join(inside, '..', '..') : inside;
  return { base, node, script: p.join(root, 'scripts', 'iniciar.js'), cwd: root };
}
