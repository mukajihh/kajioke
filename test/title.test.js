import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortTitle } from '../src/title.js';

test('shortTitle tira só os parênteses de divulgação', () => {
  assert.equal(shortTitle('Marília Mendonça - Infiel (Clipe Oficial) [HD]'), 'Marília Mendonça - Infiel');
  assert.equal(shortTitle('Queen – Bohemian Rhapsody (Official Video Remastered)'), 'Queen – Bohemian Rhapsody');
  assert.equal(shortTitle('Evidências (Ao Vivo)'), 'Evidências (Ao Vivo)');
  assert.equal(shortTitle('Envolver (Áudio Oficial)'), 'Envolver');
  assert.equal(shortTitle('Garçom (Vídeo com letra)'), 'Garçom');
  assert.equal(shortTitle('(Official Video)'), '(Official Video)');
  assert.equal(shortTitle(undefined), '');
});
