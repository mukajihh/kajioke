import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortTitle, songParts } from '../src/title.js';

test('shortTitle tira só os parênteses de divulgação', () => {
  assert.equal(shortTitle('Marília Mendonça - Infiel (Clipe Oficial) [HD]'), 'Marília Mendonça - Infiel');
  assert.equal(shortTitle('Queen – Bohemian Rhapsody (Official Video Remastered)'), 'Queen – Bohemian Rhapsody');
  assert.equal(shortTitle('Evidências (Ao Vivo)'), 'Evidências (Ao Vivo)');
  assert.equal(shortTitle('Envolver (Áudio Oficial)'), 'Envolver');
  assert.equal(shortTitle('Garçom (Vídeo com letra)'), 'Garçom');
  assert.equal(shortTitle('(Official Video)'), '(Official Video)');
  assert.equal(shortTitle(undefined), '');
});

test('songParts separa música e artista', () => {
  const of = (title, channel = '', artist = '') => songParts({ video: { title, channel }, lyrics: artist ? { artist } : null });
  assert.deepEqual(of('Tim Maia - Azul da Cor do Mar (Clipe Oficial)', 'Tim Maia'), { track: 'Azul da Cor do Mar', artist: 'Tim Maia' });
  assert.deepEqual(of('Evidências (Ao Vivo) - Chitãozinho & Xororó', 'Canal X', 'chitaozinho & xororo'), { track: 'Evidências (Ao Vivo)', artist: 'Chitãozinho & Xororó' });
  assert.deepEqual(of('Envolver', 'AnittaVEVO'), { track: 'Envolver', artist: 'Anitta' });
  assert.deepEqual(of('KARAOKÊ - Tim Maia - Você | Playback', 'Canta Brasil'), { track: 'Você', artist: 'Tim Maia' });
  assert.deepEqual(of('Infiel', 'Canta Brasil Karaokê'), { track: 'Infiel', artist: '' });
  assert.deepEqual(songParts(null), { track: '', artist: '' });
});
