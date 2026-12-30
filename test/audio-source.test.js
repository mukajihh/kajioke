import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioSource } from '../src/audio-source.js';

test('a etiqueta segue o som que está tocando (spec 019)', () => {
  assert.deepEqual(audioSource({ sound: 'band', playingStems: true }), { kind: 'stems', text: 'Banda separada' });
  assert.equal(audioSource({ sound: 'choir', playingStems: true }).text, 'Banda com coro');
  assert.deepEqual(audioSource({ sound: 'original' }), { kind: 'original', text: 'Áudio original' });
  // Voltou para o original, mas as faixas ainda são o que se ouve.
  assert.equal(audioSource({ sound: 'original', playingStems: true }).kind, 'stems');
});

test('pediram a banda, mas toca o original: diz o motivo', () => {
  assert.deepEqual(audioSource({ sound: 'band' }), { kind: 'fallback', text: 'Áudio original: preparando a banda' });
  assert.deepEqual(audioSource({ sound: 'band', failed: true }), { kind: 'fallback', text: 'Áudio original: a banda falhou' });
});
