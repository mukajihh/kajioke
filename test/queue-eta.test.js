import { test } from 'node:test';
import assert from 'node:assert/strict';
import { etaList, minutesLabel, nextTurn, queueEnd, nextPanelMode, DEFAULT_DURATION, TRANSITION } from '../src/queue-eta.js';
import { sameSinger } from '../src/away.js';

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

test('minutesLabel', () => {
  assert.equal(minutesLabel(20), 'agora');
  assert.equal(minutesLabel(90), '2 min');
  assert.equal(minutesLabel(3900), '1h05');
});

test('queueEnd: quando tocaria uma música nova no fim da fila', () => {
  assert.equal(queueEnd({ player: { current: null }, queue: [] }), 0);
  assert.equal(queueEnd({ player: { current: item(200) }, queue: [item(100)] }, 50), 150 + TRANSITION + 100 + TRANSITION);
});

test('sameSinger ignora maiúsculas, acentos e espaços; vazio não casa', () => {
  assert.ok(sameSinger(' João  Silva', 'joao silva'));
  assert.ok(!sameSinger('Ana', 'Bia'));
  assert.ok(!sameSinger('', ''));
});

test('nextTurn encontra a primeira música da pessoa', () => {
  const by = (singer, d) => ({ singer, video: { duration: d } });
  const state = { player: { current: by('Bia', 100) }, queue: [by('Ana', 60), by('Zé', 50), by('Ana', 10)] };
  assert.equal(nextTurn(state, 'bia').index, -1);
  assert.equal(nextTurn(state, 'ana', 40).seconds, 60 + TRANSITION);
  assert.deepEqual([nextTurn(state, 'Ze').index, nextTurn(state, 'Ze').item], [1, state.queue[1]]);
  assert.equal(nextTurn(state, 'Edu'), null);
  assert.equal(nextTurn(null, 'Edu'), null);
});

test('quem está ausente não tem previsão nem soma tempo para os outros (spec 022)', () => {
  const by = (singer, d) => ({ singer, video: { duration: d } });
  const state = { player: { current: null }, queue: [by('Ana', 60), by('Zé', 50), by('Ana', 10), by('Bia', 30)], away: [{ singer: 'ANA' }] };
  assert.deepEqual(etaList(state), [null, 0, null, 50 + TRANSITION]);
  assert.equal(queueEnd(state), 50 + TRANSITION + 30 + TRANSITION);
  assert.equal(nextTurn(state, 'Zé').index, 0);
  assert.equal(nextTurn(state, 'Bia').index, 1);
  assert.deepEqual(nextTurn(state, 'Ana'), { item: state.queue[0], index: 0, seconds: null, away: true });
});

test('nextPanelMode alterna hidden → pinned → auto → hidden', () => {
  assert.equal(nextPanelMode('hidden'), 'pinned');
  assert.equal(nextPanelMode('pinned'), 'auto');
  assert.equal(nextPanelMode('auto'), 'hidden');
  assert.equal(nextPanelMode('lixo'), 'hidden');
});
