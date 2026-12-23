import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AddressService } from '../src/address.js';

/** Rede de mentira: cada pacote enviado chega a todos os sockets, sem usar UDP. */
function fakeNetwork() {
  const all = new Set();
  const sent = [];
  const createMdns = ({ interface: address }) => {
    const m = new EventEmitter();
    const deliver = (kind, packet) => {
      sent.push({ from: address, kind, packet });
      setImmediate(() => all.forEach((x) => x.emit(kind, packet, { address, port: 5353 })));
    };
    m.query = (name, type) => deliver('query', { questions: [{ name, type }] });
    m.respond = (packet) => deliver('response', packet);
    m.destroy = () => all.delete(m);
    all.add(m);
    setImmediate(() => m.emit('ready'));
    return m;
  };
  return { createMdns, sent };
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
let n = 0;
const service = (net, ip, opts = {}) => new AddressService({
  file: path.join(dir, `${n++}.json`), createMdns: net.createMdns, probeMs: 10,
  addresses: () => [{ address: ip, netmask: '255.255.255.0' }], ...opts,
});

test('começa com kajioke.local, troca o nome e ele sobrevive a reinício', async () => {
  const net = fakeNetwork();
  let changes = 0;
  const s = service(net, '192.168.0.2', { onChange: () => changes++ });
  assert.equal(s.host, null);
  await s.start();
  assert.equal(s.host, 'kajioke.local');
  await s.rename('Festa do João');
  assert.equal(s.host, 'festa-do-joao.local');
  assert.equal(changes, 2);
  const bye = net.sent.find((p) => p.kind === 'response' && p.packet.answers[0].ttl === 0);
  assert.equal(bye.packet.answers[0].name, 'kajioke.local');
  await s.stop();
  assert.equal(new AddressService({ file: s.file }).name, 'festa-do-joao');
});

test('nome usado por outro aparelho é recusado e o atual continua', async () => {
  const net = fakeNetwork();
  const a = service(net, '192.168.0.2');
  await a.start();
  const b = service(net, '192.168.0.3');
  await b.start();
  assert.equal(b.host, null); // "kajioke" já é do primeiro
  assert.match(b.error, /Outro aparelho/);
  await b.rename('sala');
  assert.equal(b.host, 'sala.local');
  assert.equal(b.error, null);
  await assert.rejects(b.rename('kajioke'), /Outro aparelho/);
  assert.equal(b.host, 'sala.local');
  await a.stop();
  await b.stop();
});

test('nome inválido é recusado', async () => {
  const s = service(fakeNetwork(), '192.168.0.2');
  await s.start();
  await assert.rejects(s.rename('🎤'), /letras ou números/);
  assert.equal(s.host, 'kajioke.local');
  await s.stop();
});

test('IP novo passa a ser anunciado', async () => {
  const net = fakeNetwork();
  let ip = '192.168.0.2';
  const s = service(net, null, { addresses: () => [{ address: ip, netmask: '255.255.255.0' }] });
  await s.start();
  ip = '192.168.0.77';
  assert.equal(s.host, null);
  await s._check();
  assert.equal(s.host, 'kajioke.local');
  assert.equal(net.sent.at(-1).packet.answers[0].data, '192.168.0.77');
  await s.stop();
});

test('sem mDNS (porta ocupada) ou sem rede, fica só o IP', async () => {
  const createMdns = () => {
    const m = new EventEmitter();
    m.destroy = () => {};
    setImmediate(() => m.emit('error', new Error('EADDRINUSE')));
    return m;
  };
  const busy = service({ createMdns }, '192.168.0.2');
  await busy.start();
  assert.equal(busy.host, null);
  await assert.rejects(busy.rename('sala'), /Use o IP/);
  await busy.stop();
  const offline = service(fakeNetwork(), null, { addresses: () => [] });
  await offline.start();
  assert.equal(offline.host, null);
  await offline.stop();
});
