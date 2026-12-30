import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitReason, placeFor } from '../src/turns.js';

const q = (...names) => names.map((singer) => ({ singer }));

test('limite: conta só as que esperam, sem diferenciar maiúsculas; 0 fecha a fila', () => {
  const state = { player: { current: { singer: 'Ana' } }, queue: q('ana', 'Bia'), history: [] };
  assert.equal(limitReason(state, 'Ana', null), '');
  assert.equal(limitReason(state, 'Ana', 2), '');
  assert.match(limitReason(state, 'Ana', 1), /Ana já tem 1 música na fila. O limite é 1/);
  assert.equal(limitReason(state, 'Caio', 1), '');
  assert.match(limitReason(state, 'Caio', 0), /fechada/);
});

test('revezamento: quem ainda não cantou passa na frente, e a ordem à mão fica', () => {
  const now = Date.now();
  const state = { player: { current: { singer: 'Ana' } }, queue: q('Ana', 'Ana', 'Bia'), history: [{ singer: 'Bia', playedAt: now }, { singer: 'Caio', playedAt: now - 24 * 3600e3 }] };
  assert.equal(placeFor(state, 'Caio', false, now), 3);
  assert.equal(placeFor({ ...state, queue: q('Ana', 'Ana') }, 'Caio', true, now), 0); // de outra festa não conta
  assert.equal(placeFor(state, 'Bia', true, now), 3);
  assert.equal(placeFor({ ...state, queue: q('Duda', 'Ana', 'Ana') }, 'Edu', true, now), 1); // depois de quem também espera a primeira
  assert.equal(placeFor({ ...state, queue: q('Ana', 'Duda') }, 'Edu', true, now), 2); // alguém pôs a Ana na frente
});
