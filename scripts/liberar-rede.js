#!/usr/bin/env node
// npm run liberar-rede            → libera a porta do karaokê e o nome na rede (karaoke.local) no Firewall do Windows (só rede local)
// npm run liberar-rede -- --remover → remove a regra
// Spec 003. Só altera o sistema com a confirmação de administrador (UAC) do próprio Windows.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const RULE_PREFIX = 'Karaokê Central';

export function ruleName(port) {
  return `${RULE_PREFIX} (TCP ${port})`;
}

// mDNS: é por onde os celulares perguntam quem é "karaoke.local" (spec 010).
export const MDNS_RULE = `${RULE_PREFIX} (nome na rede, UDP 5353)`;

/** Script PowerShell (executado elevado) que cria ou remove as regras. */
export function firewallScript(port, remove = false) {
  const p = Number(port);
  if (!Number.isInteger(p) || p < 1 || p > 65535) throw new Error(`Porta inválida: ${port}`);
  const name = ruleName(p).replace(/'/g, "''");
  const del = [name, MDNS_RULE].map((n) => `Remove-NetFirewallRule -DisplayName '${n}' -ErrorAction SilentlyContinue`).join('; ');
  if (remove) return del;
  return [
    del,
    `New-NetFirewallRule -DisplayName '${name}' -Description 'Permite que celulares da rede local acessem o Karaokê Central.'` +
      ` -Direction Inbound -Action Allow -Protocol TCP -LocalPort ${p} -RemoteAddress LocalSubnet -Profile Any | Out-Null`,
    `New-NetFirewallRule -DisplayName '${MDNS_RULE}' -Description 'Permite que celulares da rede local encontrem o Karaokê Central pelo nome.'` +
      ' -Direction Inbound -Action Allow -Protocol UDP -LocalPort 5353 -RemoteAddress LocalSubnet -Profile Any | Out-Null',
  ].join('; ');
}

function main() {
  const remove = process.argv.includes('--remover');
  const port = Number(process.env.PORT) || 3000;

  if (process.platform !== 'win32') {
    console.log('Este comando só altera o Firewall do Windows.');
    if (process.platform === 'darwin') {
      console.log('No macOS: na primeira execução, clique em "Permitir" no aviso de conexões de entrada do Node.');
      console.log('Se recusou, vá em Ajustes do Sistema > Rede > Firewall > Opções e permita o "node".');
    } else {
      console.log(`No Linux com ufw: sudo ufw allow from 192.168.0.0/16 to any port ${port} proto tcp && sudo ufw allow 5353/udp`);
      console.log(`Com firewalld: sudo firewall-cmd --add-port=${port}/tcp --add-service=mdns`);
    }
    return;
  }

  const inner = firewallScript(port, remove);
  // Start-Process -Verb RunAs abre o aviso de administrador (UAC) do Windows.
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  const outer = `$p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'; exit $p.ExitCode`;
  console.log(remove
    ? `Removendo a regra "${ruleName(port)}". Confirme o aviso de administrador do Windows…`
    : `Criando a regra "${ruleName(port)}" (TCP ${port} e UDP 5353, só rede local). Confirme o aviso de administrador do Windows…`);
  const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', outer], { stdio: 'inherit' });
  if (r.status === 0) {
    console.log(remove ? 'Pronto, regra removida.' : 'Pronto! Os celulares já devem conseguir abrir o karaokê.');
  } else {
    console.error('Não foi possível alterar o firewall (o aviso de administrador foi recusado?).');
    process.exitCode = 1;
  }
}

const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
if (process.argv[1] && same(fileURLToPath(import.meta.url), process.argv[1])) main();
