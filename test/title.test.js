import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortTitle, songLabel, songParts, titleParts } from '../src/title.js';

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
  const of = (title, channel = '', artist = '') => {
    const { track, artist: who } = songParts({ video: { title, channel }, lyrics: artist ? { artist } : null });
    return { track, artist: who };
  };
  assert.deepEqual(of('Tim Maia - Azul da Cor do Mar (Clipe Oficial)', 'Tim Maia'), { track: 'Azul da Cor do Mar', artist: 'Tim Maia' });
  assert.deepEqual(of('Evidências (Ao Vivo) - Chitãozinho & Xororó', 'Canal X', 'chitaozinho & xororo'), { track: 'Evidências (Ao Vivo)', artist: 'Chitãozinho & Xororó' });
  assert.deepEqual(of('Envolver', 'AnittaVEVO'), { track: 'Envolver', artist: 'Anitta' });
  assert.deepEqual(of('KARAOKÊ - Tim Maia - Você | Playback', 'Canta Brasil'), { track: 'Você', artist: 'Tim Maia' });
  assert.deepEqual(of('Infiel', 'Canta Brasil Karaokê'), { track: 'Infiel', artist: '' });
  assert.deepEqual(songParts(null), { track: '', artist: '', sure: false });
});

test('o artista confirmado põe a música na frente (spec 019)', () => {
  const item = { video: { title: 'Talking To The Moon - Bruno Mars (Karaoke Songs With Lyrics)', channel: 'Musisi Karaoke' } };
  assert.deepEqual(titleParts(item.video.title), ['Talking To The Moon', 'Bruno Mars']);
  assert.deepEqual(songParts({ ...item, artist: 'Bruno Mars' }), { track: 'Talking To The Moon', artist: 'Bruno Mars', sure: true });
  assert.equal(songLabel({ ...item, artist: 'Bruno Mars' }), 'Talking To The Moon · Bruno Mars');
  assert.deepEqual(titleParts('🎤 Karaokê Pode Chorar - Jorge & Mateus (Cante Junto)'), ['Pode Chorar', 'Jorge & Mateus']);
  assert.deepEqual(titleParts('X - Evidências (Ao vivo) Karaokê'), ['X', 'Evidências (Ao vivo)']);
  const three = { video: { title: 'Tempo perdido - Legião Urbana - Backtracking' }, artist: 'Legião Urbana' };
  assert.deepEqual(songParts(three), { track: 'Tempo perdido', artist: 'Legião Urbana', sure: true });
});
