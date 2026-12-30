import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AdminAccess, EVENTS, denied, isLocalRequest } from '../src/admin-access.js';
import { defaultSettings } from '../src/settings.js';

const guest = {};
const admin = { admin: true };
const local = { local: true, admin: true };
const all = defaultSettings();
const onlyAdmin = { ...all, skip: 'admin', order: 'admin', adjust: 'admin' };

test('todo pedido do servidor tem um tipo e passa pela permissão', () => {
  const server = fs.readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');
  const used = [...server.matchAll(/\bon\('([\w-]+:[\w-]+|hello)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(used)].sort(), Object.keys(EVENTS).sort());
  assert.deepEqual([...server.matchAll(/socket\.on\(([^,]+),/g)].map((m) => m[1]), ['event', "'disconnect'"]);
});

test('valores iniciais: convidado pode tudo da festa e nada do admin', () => {
  for (const [event, kind] of Object.entries(EVENTS)) {
    assert.equal(Boolean(denied(event, guest, all)), ['admin', 'local'].includes(kind), event);
    assert.equal(Boolean(denied(event, admin, onlyAdmin)), kind === 'local', event);
    assert.equal(denied(event, local, onlyAdmin), '', event);
  }
  assert.ok(denied('inventado', guest, all));
});

test('"Só o admin" recusa o convidado, menos na própria música que espera', () => {
  for (const e of ['player:skip', 'player:seek', 'player:restart', 'queue:move', 'mix:set', 'lyrics:style', 'queue:remove', 'tone:set']) assert.ok(denied(e, guest, onlyAdmin), e);
  assert.equal(denied('player:pause', guest, onlyAdmin), '');
  const item = { singer: 'Ana' };
  assert.equal(denied('queue:remove', guest, onlyAdmin, { singer: 'ana', item }), '');
  assert.ok(denied('queue:remove', guest, onlyAdmin, { singer: 'Bia', item }));
  assert.ok(denied('queue:move', guest, onlyAdmin, { singer: 'Ana', item }));
  assert.ok(denied('tone:set', guest, onlyAdmin, { singer: 'Ana', item: null })); // já está tocando
});

test('só página do Kajiokê aberta neste computador entra sem PIN (RF-004)', () => {
  const here = { ips: ['192.168.0.10'], names: ['kajioke.local'] };
  const is = (address, headers) => isLocalRequest({ address, headers }, here);
  assert.equal(is('::1', { host: 'localhost:3000' }), true);
  assert.equal(is('::ffff:127.0.0.1', { host: 'localhost:3000', origin: 'http://localhost:3000', 'sec-fetch-site': 'same-origin' }), true);
  assert.equal(is('192.168.0.10', { host: 'kajioke.local', origin: 'http://kajioke.local' }), true);
  assert.equal(is('192.168.0.22', { host: 'localhost' }), false);
  assert.equal(is('127.0.0.1', { host: 'localhost', origin: 'https://site.com' }), false);
  assert.equal(is('127.0.0.1', { host: 'site.com', origin: 'http://site.com' }), false); // domínio apontado para cá
  assert.equal(is('127.0.0.1', { host: 'localhost', 'sec-fetch-site': 'cross-site' }), false);
});

test('PIN sorteado: muda a cada abertura e não vai para o disco', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'admin.json');
  const a = new AdminAccess({ file, draw: () => 42 });
  assert.equal(a.drawn, '0042');
  assert.ok(a.has(a.enter('0042', 'x')));
  assert.equal(fs.existsSync(file), false);
  assert.throws(() => a.setPin('12a4'), /4 números/);
  const old = a.enter('0042', 'x');
  a.setPin('1234');
  assert.equal(a.has(old), false); // quem usava o antigo digita o novo
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /1234"/);
  const b = new AdminAccess({ file });
  assert.equal(b.drawn, null);
  assert.ok(b.has(b.enter('1234', 'x')));
  assert.equal(b.has('1234'), false);
  fs.rmSync(dir, { recursive: true });
});

test('5 erros seguidos fazem aquele aparelho esperar 1 minuto', () => {
  let now = 0;
  const a = new AdminAccess({ now: () => now, draw: () => 1 });
  for (let i = 0; i < 5; i++) assert.throws(() => a.enter('9999', 'x'), /errado/);
  assert.throws(() => a.enter('0001', 'x'), /Espere 60 s/);
  assert.ok(a.enter('0001', 'y')); // outro aparelho
  now = 60001;
  assert.ok(a.enter('0001', 'x'));
});
