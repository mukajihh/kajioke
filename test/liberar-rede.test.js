import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firewallScript, ruleName, MDNS_RULE } from '../scripts/liberar-rede.js';

test('regra limitada à porta TCP e à sub-rede local, sem duplicar', () => {
  const s = firewallScript(3000);
  assert.match(s, /^Remove-NetFirewallRule -DisplayName 'Karaokê Central \(TCP 3000\)'/);
  assert.match(s, /-Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet/);
  assert.match(s, /-Protocol UDP -LocalPort 5353 -RemoteAddress LocalSubnet/);
});

test('remover só apaga as regras', () => {
  const s = firewallScript(8080, true);
  for (const name of [ruleName(8080), MDNS_RULE]) assert.ok(s.includes(`Remove-NetFirewallRule -DisplayName '${name}'`));
  assert.doesNotMatch(s, /New-NetFirewallRule/);
});

test('libera a porta 80 e a de reserva', () => {
  const s = firewallScript([80, 3000]);
  for (const p of [80, 3000]) assert.match(s, new RegExp(`-Protocol TCP -LocalPort ${p} `));
});

test('rejeita porta inválida', () => {
  assert.throws(() => firewallScript('3000; calc'), /Porta inválida/);
  assert.throws(() => firewallScript(70000), /Porta inválida/);
});
