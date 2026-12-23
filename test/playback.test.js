import { test } from 'node:test';
import assert from 'node:assert/strict';
import { livePosition, seekTarget } from '../src/playback.js';

test('livePosition soma o tempo desde o último aviso só enquanto toca', () => {
  assert.equal(livePosition({ position: 10, at: 1000, moving: true }, 1500), 10.5);
  assert.equal(livePosition({ position: 10, at: 1000, moving: false }, 1500), 10);
  assert.equal(livePosition({ position: 10, at: 1000, moving: true }, 60000), 12);
  assert.equal(livePosition({ position: 10, at: 1000, moving: true }, 500), 10);
});

test('seekTarget aceita ponto absoluto ou soma e respeita os limites', () => {
  assert.equal(seekTarget(50, 200, { to: 120.5 }), 120.5);
  assert.equal(seekTarget(50, 200, { delta: 10 }), 60);
  assert.equal(seekTarget(5, 200, { delta: -10 }), 0);
  assert.equal(seekTarget(195, 200, { delta: 10 }), 199);
  assert.equal(seekTarget(0, 200, { to: 9999 }), 199);
});

test('seekTarget recusa pedido inválido', () => {
  for (const bad of [undefined, {}, { to: 'x' }, { to: NaN }, { delta: null }]) assert.equal(seekTarget(5, 200, bad), null);
});
