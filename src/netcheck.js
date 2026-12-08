// Diagnóstico de acesso pela rede local (spec 003).
// No Windows, uma rede marcada como "Pública" costuma bloquear o Node no firewall.
import { execFile } from 'node:child_process';

// NetworkCategory do Get-NetConnectionProfile: 0 = Pública, 1 = Particular, 2 = Domínio.
const PUBLIC = new Set([0, 'Public']);

/**
 * @param {{InterfaceAlias: string, Name?: string, NetworkCategory: number|string}[]} profiles
 * @param {string} iface nome da interface do endereço mostrado aos celulares
 * @param {number} port
 * @returns {string[]} avisos (vazio = tudo certo)
 */
export function analyzeProfiles(profiles, iface, port) {
  const list = Array.isArray(profiles) ? profiles : profiles ? [profiles] : [];
  const p = list.find((x) => x?.InterfaceAlias === iface);
  if (!p || !PUBLIC.has(p.NetworkCategory)) return [];
  const rede = p.Name ? `"${p.Name}"` : `da interface ${iface}`;
  return [
    `A rede ${rede} está como Pública no Windows, e o firewall pode bloquear os celulares. ` +
    `Mude para Particular em Configurações > Rede e Internet > ${iface} > Perfil de rede, ` +
    `ou rode "npm run liberar-rede" para liberar só a porta ${port} na rede local.`,
  ];
}

function run(cmd, args, timeout = 4000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, windowsHide: true }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

/** Devolve avisos de rede. Nunca lança: em qualquer falha, devolve []. */
export async function checkNetwork({ iface, port, platform = process.platform, exec = run } = {}) {
  if (platform !== 'win32' || !iface) return [];
  try {
    const out = await exec('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      'Get-NetConnectionProfile | Select-Object InterfaceAlias,Name,NetworkCategory | ConvertTo-Json -Compress',
    ]);
    return analyzeProfiles(JSON.parse(String(out).trim() || '[]'), iface, port);
  } catch {
    return [];
  }
}
