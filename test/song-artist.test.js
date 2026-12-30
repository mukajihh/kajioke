import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artistByVotes, findArtist } from '../src/song-artist.js';

const song = (artistName, trackName) => ({ artistName, trackName });
const replies = (list, urls = []) => async (url) => { urls.push(url); return { ok: true, json: async () => list }; };

test('o acervo diz qual parte é o artista, nas duas ordens', () => {
  const songs = [song('Bruno Mars', 'Talking to the Moon'), song('Bruno Mars', 'Talking To The Moon (Acoustic)')];
  assert.equal(artistByVotes(['Talking To The Moon', 'Bruno Mars'], songs), 'Bruno Mars');
  assert.equal(artistByVotes(['Bruno Mars', 'Talking To The Moon'], songs), 'Bruno Mars');
  assert.equal(artistByVotes(['Evidências', 'Chitãozinho e Xororó'], [song('Chitãozinho & Xororó', 'Evidências')]), 'Chitãozinho e Xororó');
  assert.equal(artistByVotes(['A', 'B'], []), null);
});

test('só consulta quando o título deixa dúvida, e falha sem erro', async () => {
  const urls = [];
  const ask = replies([song('Radiohead', 'Creep')], urls);
  assert.equal(await findArtist({ title: 'Creep - Radiohead (Karaoke)', channel: 'KaraFun' }, ask), 'Radiohead');
  assert.equal(await findArtist({ title: 'Radiohead - Creep', channel: 'Radiohead' }, ask), null);
  assert.equal(await findArtist({ title: 'Creep' }, ask), null);
  assert.equal(urls.length, 1);
  assert.equal(await findArtist({ title: 'Creep - Radiohead' }, async () => { throw new Error('sem internet'); }), null);
});
