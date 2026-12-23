import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { findRunning, listenOnFirst, portsToTry } from '../src/port.js';

const HOST = '127.0.0.1';
const open = async (t, handler) => {
  const s = createServer(handler);
  t.after(() => s.close());
  return { s, port: await listenOnFirst(s, [0], HOST) };
};

test('tenta 80 e depois 3000; com PORT definida, só ela', () => {
  assert.deepEqual(portsToTry({}), [80, 3000]);
  assert.deepEqual(portsToTry({ PORT: '8080' }), [8080]);
});

test('porta ocupada passa para a próxima; sem próxima, explica', async (t) => {
  const busy = await open(t);
  const s = createServer();
  t.after(() => s.close());
  await assert.rejects(listenOnFirst(createServer(), [busy.port], HOST), new RegExp(`a porta ${busy.port} está em uso`));
  assert.notEqual(await listenOnFirst(s, [busy.port, 0], HOST), busy.port);
});

test('findRunning reconhece o karaokê e ignora outros programas', async (t) => {
  const other = await open(t, (_req, res) => res.end('<html>'));
  const karaoke = await open(t, (_req, res) => res.end(JSON.stringify({ urls: ['http://x'] })));
  assert.equal(await findRunning([other.port]), null);
  assert.equal(await findRunning([other.port, karaoke.port]), karaoke.port);
});
