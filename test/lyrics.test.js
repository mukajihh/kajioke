import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLrc, parseVideoTitle, scoreCandidate, findLyrics, pickBest } from '../src/lyrics.js';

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

test('Bohemian Rhapsody: descarta gravação com duração muito diferente do vídeo', async () => {
  const candidates = [
    { id: 1, trackName: 'Bohemian Rhapsody', artistName: 'Ke personajes', duration: 149, syncedLyrics: '[00:01.00]a' },
    { id: 2, trackName: 'Bohemian Rhapsody', artistName: 'Queen', duration: 355, syncedLyrics: '[00:01.00]b' },
  ];
  const fakeFetch = async () => ({ ok: true, status: 200, json: async () => candidates });
  for (const [title, channel] of [['Bohemian Rhapsody Karaoke', 'Sing King'], ['Bohemian Rhapsody | Karaoke Version | KaraFun', 'KaraFun']]) {
    assert.equal(parseVideoTitle(title, channel).artist, '', `${channel} não é artista`);
    const l = await findLyrics({ title, channel, duration: 360 }, fakeFetch);
    assert.equal(l.artist, 'Queen');
  }
  const info = { artist: '', track: 'Bohemian Rhapsody', duration: 360 };
  assert.ok(scoreCandidate(candidates[1], info) - scoreCandidate(candidates[0], info) >= 60);
});

test('pickBest aceita título no formato "Música - Artista"', () => {
  const info = parseVideoTitle('Evidências - Chitãozinho e Xororó (Karaokê Version)', 'Singer! Karaokê');
  const c = { id: 7, trackName: 'Evidências', artistName: 'Chitãozinho e Xororó', duration: 296, syncedLyrics: '[00:01]x' };
  assert.equal(pickBest([c], { ...info, duration: 298 }).id, 7);
});

test('pickBest descarta candidatos de outra música', () => {
  const info = { artist: 'Tim Maia', track: 'Azul da Cor do Mar', duration: 200 };
  const other = { id: 1, trackName: 'Gostava Tanto de Você', artistName: 'Tim Maia', duration: 200, syncedLyrics: '[00:01]x' };
  assert.equal(pickBest([other], info), null);
  const right = { ...other, id: 2, trackName: 'Azul da Cor do Mar' };
  assert.equal(pickBest([other, right], info).id, 2);
});

test('entre letras equivalentes, prefere a que tem tempo por palavra e busca o arquivo dela (spec 015)', async () => {
  const base = { trackName: 'Evidências', artistName: 'Chitãozinho & Xororó', duration: 281, syncedLyrics: '[00:10.00]Quando eu' };
  const lyricsfile = 'lines:\n  - text: Quando eu\n    start_ms: 10000\n    words:\n      - {text: Quando, start_ms: 10000}\n      - {text: eu, start_ms: 10500, end_ms: 11000}\n';
  const fake = (getOk) => async (url) => ({
    ok: getOk || !url.includes('/get/'), status: getOk || !url.includes('/get/') ? 200 : 500,
    json: async () => (url.includes('/get/2') ? { ...base, id: 2, hasWordSync: true, lyricsfile }
      : [{ ...base, id: 1 }, { ...base, id: 2, hasWordSync: true }, { ...base, id: 3, duration: 288, hasWordSync: true }]),
  });
  const video = { title: 'Chitãozinho & Xororó - Evidências', channel: '', duration: 281 };
  const l = await findLyrics(video, fake(true));
  assert.equal(l.id, 2);
  assert.equal(l.timing, 'words');
  assert.deepEqual(l.synced, [{ t: 10, text: 'Quando eu', words: [[10, 10.5, 0, 6], [10.5, 11, 7, 9]] }]);
  // Sem o arquivo, a letra continua valendo por linha.
  const semArquivo = await findLyrics(video, fake(false));
  assert.equal(semArquivo.id, 2);
  assert.equal(semArquivo.timing, undefined);
});
