import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasBurnedLyrics } from '../src/burned-lyrics.js';
import { Store } from '../src/state.js';

test('reconhece vídeo de karaokê pelo título ou pelo canal', () => {
  for (const title of ['Evidências (Karaokê Version)', 'Creep (KARAOKE)', 'Tempo Perdido - Videokê']) assert.ok(hasBurnedLyrics({ title }), title);
  assert.ok(hasBurnedLyrics({ title: 'Queen - Bohemian Rhapsody', channel: 'Sing King' }));
  for (const title of ['Evidências (Ao Vivo)', 'Creep (Instrumental)', 'Garota de Ipanema - Playback']) assert.ok(!hasBurnedLyrics({ title, channel: 'Radiohead' }), title);
  assert.ok(!hasBurnedLyrics());
});

const video = (title) => ({ videoId: 'abcdefghijk', title, channel: 'C', duration: 200 });

test('karaokê entra na fila com a letra escondida; os outros seguem a escolha geral', () => {
  const s = new Store();
  assert.equal(s.add(video('A (Karaokê)'), 'Bia').showLyrics, false);
  assert.equal('showLyrics' in s.add(video('B'), 'Bia'), false);
});

test('mostrar a letra num karaokê vale só para aquela música', () => {
  const s = new Store();
  s.add(video('A (Karaokê)'), 'Bia'); // entra tocando
  s.add(video('B'), 'Bia');
  s.toggleLyrics();
  assert.equal(s.state.player.current.showLyrics, true);
  assert.equal(s.state.player.showLyrics, true);
  s.toggleLyrics();
  s.next();
  assert.equal(s.state.player.showLyrics, true); // a próxima não foi afetada
  s.toggleLyrics();
  assert.equal(s.state.player.showLyrics, false);
  s.revealLyrics(s.state.player.current.id); // música comum: nada muda
  assert.equal('showLyrics' in s.state.player.current, false);
  // Cantar de novo volta ao automático.
  assert.equal(s.readd(s.state.history[0].id, 'Leo').showLyrics, false);
});

test('escolher uma letra à mão num karaokê mostra a letra', () => {
  const s = new Store();
  const item = s.add(video('A (Karaokê)'), 'Bia');
  s.revealLyrics(item.id);
  assert.equal(item.showLyrics, true);
});
