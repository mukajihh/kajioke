import { test } from 'node:test';
import assert from 'node:assert/strict';
import { etaList, formatEta, nextPanelMode, DEFAULT_DURATION, TRANSITION } from '../src/queue-eta.js';

const item = (d) => ({ video: { duration: d } });

test('etaList soma o restante da atual e as durações anteriores', () => {
  const state = { player: { current: item(200) }, queue: [item(100), item(0), item(50)] };
  assert.deepEqual(etaList(state, 50), [
    150 + TRANSITION,
    150 + TRANSITION + 100 + TRANSITION,
    150 + TRANSITION + 100 + TRANSITION + DEFAULT_DURATION + TRANSITION,
  ]);
});

test('etaList sem música tocando começa do zero', () => {
  assert.deepEqual(etaList({ player: { current: null }, queue: [item(60), item(60)] }), [0, 60 + TRANSITION]);
  assert.deepEqual(etaList(null), []);
});

test('etaList não fica negativo se a posição passar da duração', () => {
  assert.deepEqual(etaList({ player: { current: item(100) }, queue: [item(10)] }, 500), [TRANSITION]);
});

test('formatEta', () => {
  assert.equal(formatEta(20), 'agora');
  assert.equal(formatEta(90), 'em ~2 min');
  assert.equal(formatEta(3900), 'em ~1h05');
});

test('nextPanelMode alterna auto → pinned → hidden → auto', () => {
  assert.equal(nextPanelMode('auto'), 'pinned');
  assert.equal(nextPanelMode('pinned'), 'hidden');
  assert.equal(nextPanelMode('hidden'), 'auto');
  assert.equal(nextPanelMode('lixo'), 'auto');
});
