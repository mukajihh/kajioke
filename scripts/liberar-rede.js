#!/usr/bin/env node
// npm run liberar-rede            → libera a porta do karaokê e o nome na rede (karaoke.local) no Firewall do Windows (só rede local)
// npm run liberar-rede -- --remover → remove a regra
// Spec 003. Só altera o sistema com a confirmação de administrador (UAC) do próprio Windows.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { portsToTry } from '../src/port.js';

// Nome antigo, mantido de propósito: assim as regras já criadas são substituídas ou removidas (spec 017).
export const RULE_PREFIX = 'Karaokê Central';

export function ruleName(port) {
  return `${RULE_PREFIX} (TCP ${port})`;
}

// mDNS: é por onde os celulares perguntam quem é "karaoke.local" (spec 010).
export const MDNS_RULE = `${RULE_PREFIX} (nome na rede, UDP 5353)`;

/** Script PowerShell (executado elevado) que cria ou remove as regras das portas dadas e a do nome. */
export function firewallScript(ports, remove = false) {
  const list = [].concat(ports).map((port) => {
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1 || p > 65535) throw new Error(`Porta inválida: ${port}`);
    return p;
  });
  const rules = [
    ...list.map((p) => ({ name: ruleName(p), protocol: 'TCP', port: p, why: 'acessem o Kajiokê' })),
    { name: MDNS_RULE, protocol: 'UDP', port: 5353, why: 'encontrem o Kajiokê pelo nome' },
  ];
  return rules.flatMap((r) => [
    `Remove-NetFirewallRule -DisplayName '${r.name}' -ErrorAction SilentlyContinue`,
    ...(remove ? [] : [
      `New-NetFirewallRule -DisplayName '${r.name}' -Description 'Permite que celulares da rede local ${r.why}.'` +
        ` -Direction Inbound -Action Allow -Protocol ${r.protocol} -LocalPort ${r.port} -RemoteAddress LocalSubnet -Profile Any | Out-Null`,
    ]),
  ]).join('; ');
}

function main() {
  const remove = process.argv.includes('--remover');
  const ports = portsToTry();
  const portList = ports.join(' e ');

  if (process.platform !== 'win32') {
    console.log('Este comando só altera o Firewall do Windows.');
    if (process.platform === 'darwin') {
      console.log('No macOS: na primeira execução, clique em "Permitir" no aviso de conexões de entrada do Node.');
      console.log('Se recusou, vá em Ajustes do Sistema > Rede > Firewall > Opções e permita o "node".');
    } else {
      console.log(`No Linux com ufw: sudo ufw allow from 192.168.0.0/16 to any port ${ports} proto tcp && sudo ufw allow 5353/udp`);
      console.log(`Com firewalld: sudo firewall-cmd ${ports.map((p) => `--add-port=${p}/tcp`).join(' ')} --add-service=mdns`);
    }
    return;
  }

  const inner = firewallScript(ports, remove);
  // Start-Process -Verb RunAs abre o aviso de administrador (UAC) do Windows.
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  const outer = `$p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'; exit $p.ExitCode`;
  console.log(remove
    ? `Removendo as regras do Kajiokê (TCP ${portList} e UDP 5353). Confirme o aviso de administrador do Windows…`
    : `Criando as regras do Kajiokê (TCP ${portList} e UDP 5353, só rede local). Confirme o aviso de administrador do Windows…`);
  const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', outer], { stdio: 'inherit' });
  if (r.status === 0) {
    console.log(remove ? 'Pronto, regras removidas.' : 'Pronto! Os celulares já devem conseguir abrir o karaokê.');
  } else {
    console.error('Não foi possível alterar o firewall (o aviso de administrador foi recusado?).');
    process.exitCode = 1;
  }
}

const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
if (process.argv[1] && same(fileURLToPath(import.meta.url), process.argv[1])) main();
