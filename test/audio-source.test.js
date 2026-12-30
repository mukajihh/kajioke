import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioSource } from '../src/audio-source.js';

test('a etiqueta segue o som que está tocando (spec 019)', () => {
  assert.deepEqual(audioSource({ separate: true, playingStems: true }), { kind: 'stems', text: 'Banda separada' });
  assert.deepEqual(audioSource({ separate: false }), { kind: 'original', text: 'Áudio original' });
  // Voltou para o original, mas as faixas ainda são o que se ouve.
  assert.equal(audioSource({ separate: false, playingStems: true }).kind, 'stems');
});

test('pediram a banda, mas toca o original: diz o motivo', () => {
  assert.deepEqual(audioSource({ separate: true }), { kind: 'fallback', text: 'Áudio original: preparando a banda' });
  assert.deepEqual(audioSource({ separate: true, failed: true }), { kind: 'fallback', text: 'Áudio original: a banda falhou' });
});
