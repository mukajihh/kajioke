import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLrc, parseVideoTitle, scoreCandidate, findLyrics } from '../src/lyrics.js';

test('parseLrc lê tempos, múltiplas tags e ignora metadados', () => {
  const lrc = '[ar:Artista]\n[00:12.34]Primeira linha\n[00:05.00][01:00.50]Refrão\n[00:20]\n';
  assert.deepEqual(parseLrc(lrc), [
    { t: 5, text: 'Refrão' },
    { t: 12.34, text: 'Primeira linha' },
    { t: 20, text: '' },
    { t: 60.5, text: 'Refrão' },
  ]);
  assert.deepEqual(parseLrc(null), []);
});

test('parseVideoTitle remove ruído de karaokê e separa artista/música', () => {
  assert.deepEqual(
    parseVideoTitle('Chitãozinho & Xororó - Evidências (Karaokê Version)', 'Canal Karaoke'),
    { artist: 'Chitãozinho & Xororó', track: 'Evidências', query: 'Chitãozinho & Xororó Evidências' },
  );
  const r = parseVideoTitle('KARAOKÊ - Tim Maia - Gostava Tanto de Você [Playback]');
  assert.equal(r.artist, 'Tim Maia');
  assert.equal(r.track, 'Gostava Tanto de Você');
  const s = parseVideoTitle('Bohemian Rhapsody | Karaoke Version | KaraFun', 'Queen');
  assert.equal(s.artist, 'Queen');
  assert.equal(s.track, 'Bohemian Rhapsody');
});

test('scoreCandidate prefere letra sincronizada com duração próxima', () => {
  const info = { artist: 'Tim Maia', track: 'Azul da Cor do Mar', duration: 200 };
  const good = { trackName: 'Azul da Cor do Mar', artistName: 'Tim Maia', duration: 202, syncedLyrics: '[00:01]x' };
  const plain = { ...good, syncedLyrics: null, plainLyrics: 'x' };
  const far = { ...good, duration: 400 };
  assert.ok(scoreCandidate(good, info) > scoreCandidate(plain, info));
  assert.ok(scoreCandidate(good, info) > scoreCandidate(far, info));
  assert.ok(scoreCandidate({ ...good, instrumental: true }, info) < 0);
});

test('findLyrics consulta o LRCLIB e devolve a melhor letra', async () => {
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(url);
    return {
      ok: true, status: 200,
      json: async () => [
        { id: 1, trackName: 'Evidências', artistName: 'Outro', duration: 100, plainLyrics: 'x' },
        { id: 2, trackName: 'Evidências', artistName: 'Chitãozinho & Xororó', duration: 281, syncedLyrics: '[00:10.00]Quando eu digo' },
      ],
    };
  };
  const l = await findLyrics({ title: 'Chitãozinho & Xororó - Evidências (Karaokê)', duration: 284 }, fakeFetch);
  assert.equal(l.id, 2);
  assert.deepEqual(l.synced, [{ t: 10, text: 'Quando eu digo' }]);
  assert.match(calls[0], /lrclib\.net\/api\/search/);
});

test('findLyrics devolve null quando nada combina', async () => {
  const fakeFetch = async () => ({ ok: true, status: 200, json: async () => [] });
  assert.equal(await findLyrics({ title: 'xyz', duration: 10 }, fakeFetch), null);
});
