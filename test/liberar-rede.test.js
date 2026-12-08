import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firewallScript, ruleName } from '../scripts/liberar-rede.js';

test('regra limitada à porta TCP e à sub-rede local, sem duplicar', () => {
  const s = firewallScript(3000);
  assert.match(s, /^Remove-NetFirewallRule -DisplayName 'Karaokê Central \(TCP 3000\)'/);
  assert.match(s, /-Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet/);
});

test('remover só apaga a regra', () => {
  assert.equal(firewallScript(8080, true), `Remove-NetFirewallRule -DisplayName '${ruleName(8080)}' -ErrorAction SilentlyContinue`);
});

test('rejeita porta inválida', () => {
  assert.throws(() => firewallScript('3000; calc'), /Porta inválida/);
  assert.throws(() => firewallScript(70000), /Porta inválida/);
});
