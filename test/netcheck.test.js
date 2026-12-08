import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeProfiles, checkNetwork } from '../src/netcheck.js';

const profiles = [
  { InterfaceAlias: 'Wi-Fi', Name: 'Mukajihh', NetworkCategory: 0 },
  { InterfaceAlias: 'Radmin VPN', Name: 'Rede', NetworkCategory: 1 },
];

test('avisa quando a interface dos celulares está como Pública', () => {
  const [w] = analyzeProfiles(profiles, 'Wi-Fi', 3000);
  assert.match(w, /"Mukajihh" está como Pública/);
  assert.match(w, /npm run liberar-rede/);
  assert.match(w, /porta 3000/);
});

test('não avisa para rede Particular, interface desconhecida ou objeto único', () => {
  assert.deepEqual(analyzeProfiles(profiles, 'Radmin VPN', 3000), []);
  assert.deepEqual(analyzeProfiles(profiles, 'Ethernet', 3000), []);
  assert.equal(analyzeProfiles(profiles[0], 'Wi-Fi', 3000).length, 1); // ConvertTo-Json com 1 item
  assert.deepEqual(analyzeProfiles(null, 'Wi-Fi', 3000), []);
});

test('checkNetwork só roda no Windows e nunca lança', async () => {
  assert.deepEqual(await checkNetwork({ iface: 'Wi-Fi', port: 3000, platform: 'linux' }), []);
  const ok = await checkNetwork({ iface: 'Wi-Fi', port: 3000, platform: 'win32', exec: async () => JSON.stringify(profiles) });
  assert.equal(ok.length, 1);
  const fail = await checkNetwork({ iface: 'Wi-Fi', port: 3000, platform: 'win32', exec: async () => { throw new Error('x'); } });
  assert.deepEqual(fail, []);
  const junk = await checkNetwork({ iface: 'Wi-Fi', port: 3000, platform: 'win32', exec: async () => 'não é json' });
  assert.deepEqual(junk, []);
});
