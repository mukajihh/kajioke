import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TONE_LIMIT, normalizeTone, applyToneChange, KEY_MIN_CONFIDENCE, keyNames, parseKey } from '../src/tone.js';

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

test('keyNames dá o tom original e os de cada mudança, e se cala quando não há certeza (spec 013)', () => {
  const am = keyNames({ tonic: 9, mode: 'minor', confidence: 0.65 });
  assert.equal(am.length, 12);
  assert.equal(am[0], 'Lá menor');
  assert.equal(am[1], 'Si♭ menor'); // +0,5
  assert.equal(am[11], 'Sol♯ menor'); // −0,5
  assert.equal(keyNames({ tonic: 10, mode: 'major', confidence: 0.83 })[3], 'Ré♭ maior');
  assert.equal(keyNames({ tonic: 1, mode: 'major', confidence: KEY_MIN_CONFIDENCE })[0], 'Ré♭ maior');
  for (const none of [{ tonic: 11, mode: 'major', confidence: 0.26 }, null, undefined]) assert.equal(keyNames(none), null);
});

test('parseKey só aceita a resposta de scripts/tom.py', () => {
  assert.deepEqual(parseKey('{"tonic": 9, "mode": "minor", "confidence": 0.652}'), { tonic: 9, mode: 'minor', confidence: 0.652 });
  for (const bad of ['', 'oi', 'null', '{"tonic": 12, "mode": "minor", "confidence": 1}', '{"tonic": 1, "mode": "x", "confidence": 1}', '{"tonic": 1, "mode": "major"}']) assert.equal(parseKey(bad), null, bad);
});
