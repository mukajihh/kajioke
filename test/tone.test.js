import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TONE_LIMIT, normalizeTone, applyToneChange } from '../src/tone.js';

test('normalizeTone arredonda, limita e trata inválido como tom original', () => {
  assert.equal(normalizeTone(undefined), 0);
  assert.equal(normalizeTone('x'), 0);
  assert.equal(normalizeTone(2.4), 2);
  assert.equal(normalizeTone(99), TONE_LIMIT);
  assert.equal(normalizeTone(-99), -TONE_LIMIT);
  assert.ok(Object.is(normalizeTone(-0.2), 0)); // nunca −0
});

test('applyToneChange soma passos, aceita valor absoluto e respeita o limite', () => {
  assert.equal(applyToneChange(undefined, { step: 1 }), 1);
  assert.equal(applyToneChange(1, { step: -2 }), -1);
  assert.equal(applyToneChange(TONE_LIMIT, { step: 1 }), TONE_LIMIT);
  assert.equal(applyToneChange(4, { tone: 0 }), 0);
  assert.equal(applyToneChange(4), 4);
});
