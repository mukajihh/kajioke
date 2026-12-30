import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLrc, findLyrics, pickBest, pickUnsure } from '../src/lyrics.js';
import { parseSong } from '../src/song-info.js';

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
  const l = await findLyrics({ title: 'Chitãozinho & Xororó - Evidências (Karaokê)', duration: 282 }, fakeFetch);
  assert.equal(l.id, 2);
  assert.deepEqual(l.synced, [{ t: 10, text: 'Quando eu digo' }]);
  assert.match(calls[0], /lrclib\.net\/api\/search/);
});

test('findLyrics devolve null quando nada combina', async () => {
  const fakeFetch = async () => ({ ok: true, status: 200, json: async () => [] });
  assert.equal(await findLyrics({ title: 'xyz', duration: 10 }, fakeFetch), null);
});

const letra = (id, trackName, artistName, duration, extra = {}) => ({ id, trackName, artistName, duration, syncedLyrics: `[00:01.00]linha ${id}`, ...extra });
const acervo = (list, calls = []) => async (url) => { calls.push(decodeURIComponent(url)); return { ok: true, status: 200, json: async () => list }; };

test('só vale letra com a duração do vídeo, com 1 s de tolerância (spec 018)', async () => {
  const list = [letra(1, 'Bohemian Rhapsody', 'Queen', 355)];
  const id = async (duration) => (await findLyrics({ title: 'Queen - Bohemian Rhapsody', duration }, acervo(list)))?.id;
  assert.equal(await id(356), 1);
  assert.equal(await id(354), 1);
  assert.equal(await id(357), undefined);
  assert.equal(await id(0), undefined, 'sem duração, nada pode ser conferido');
});

test('com a mesma duração, prefere a mesma gravação e depois a mesma versão', () => {
  const song = parseSong({ title: 'Djavan - Oceano (Ao Vivo em Maceió)' });
  const normal = letra(1, 'Oceano', 'Djavan', 300);
  const live = letra(2, 'Oceano - Ao Vivo', 'Djavan', 301);
  const place = letra(3, 'Oceano (Ao Vivo em Maceió)', 'Djavan', 301);
  assert.equal(pickBest([normal, live, place], song, 300).id, 3);
  assert.equal(pickBest([normal, live], song, 300).id, 2);
  assert.equal(pickBest([normal], song, 300).id, 1, 'a duração bate: vale a versão que houver');
  assert.equal(pickBest([live, normal], parseSong({ title: 'Djavan - Oceano' }), 301).id, 1);
});

test('a busca para no primeiro nível que serve e segue até o mais genérico', async () => {
  const video = { title: 'Djavan - Oceano (Ao Vivo em Maceió)', duration: 300 };
  let calls = [];
  await findLyrics(video, acervo([letra(1, 'Oceano', 'Djavan', 301)], calls));
  assert.equal(calls.length, 1);
  assert.match(calls[0], /q=djavan oceano ao vivo maceio$/);
  calls = [];
  assert.equal(await findLyrics(video, acervo([letra(1, 'Oceano', 'Djavan', 250)], calls)), null);
  assert.match(calls.at(-1), /q=oceano$/);
});

test('letra sem tempo só vale se não houver uma sincronizada mais adiante', async () => {
  const plain = letra(1, 'Oceano', 'Djavan', 300, { syncedLyrics: null, plainLyrics: 'x' });
  let n = 0;
  const later = async () => ({ ok: true, status: 200, json: async () => (n++ ? [letra(2, 'Oceano', 'Djavan', 301)] : [plain]) });
  assert.equal((await findLyrics({ title: 'Djavan - Oceano', duration: 300 }, later)).id, 2);
  assert.equal((await findLyrics({ title: 'Djavan - Oceano', duration: 300 }, acervo([plain]))).id, 1);
});

test('aceita "Música - Artista" e recusa outra música, outro artista e instrumental', () => {
  const song = parseSong({ title: 'Evidências - Chitãozinho e Xororó (Karaokê Version)', channel: 'Singer! Karaokê' });
  assert.equal(pickBest([letra(7, 'Evidências', 'Chitãozinho & Xororó', 298.6)], song, 298).id, 7);
  const tim = parseSong({ title: 'Tim Maia - Azul da Cor do Mar' });
  assert.equal(pickBest([
    letra(1, 'Gostava Tanto de Você', 'Tim Maia', 200), letra(2, 'Azul da Cor do Mar', 'Outra Pessoa', 200),
    letra(3, 'Azul da Cor do Mar', 'Tim Maia', 200, { instrumental: true }),
  ], tim, 200), null);
});

test('remix com a mesma duração não serve, a não ser que o vídeo seja o remix', async () => {
  const list = [letra(1, 'Nosso Quadro (Lo-Fi Remix)', 'Ana Castela', 180), letra(2, 'Nosso Quadro (Ao Vivo)', 'Ana Castela', 181)];
  const id = async (title) => (await findLyrics({ title, duration: 180 }, acervo(list)))?.id;
  assert.equal(await id('Ana Castela - Nosso Quadro'), 2);
  assert.equal(await id('Ana Castela - Nosso Quadro (Lo-Fi Remix)'), 1);
});

test('sem artista no título, só aceita se as letras candidatas concordarem', () => {
  const song = parseSong({ title: 'Hello', channel: 'Canal do Fã' });
  const adele = letra(1, 'Hello', 'Adele', 295); const lionel = letra(2, 'Hello', 'Lionel Richie', 296, { syncedLyrics: '[00:01.00]outra coisa' });
  assert.equal(pickBest([adele], song, 295), null);
  assert.equal(pickUnsure([adele], song, 295).id, 1);
  assert.equal(pickUnsure([adele, lionel], song, 295), null);
  const cover = { ...adele, id: 3, artistName: 'Banda Cover' };
  assert.equal(pickUnsure([adele, cover], song, 295).id, 1);
  assert.equal(pickUnsure([adele], parseSong({ title: 'Outra - Hello' }), 295), null);
});

test('falha em uma busca não vira "não encontrada", mas também não impede as outras', async () => {
  const fail = { ok: false, status: 500 };
  await assert.rejects(findLyrics({ title: 'Djavan - Oceano', duration: 300 }, async () => fail), /500/);
  let n = 0;
  const once = async () => (n++ ? { ok: true, status: 200, json: async () => [letra(1, 'Oceano', 'Djavan', 300)] } : fail);
  assert.equal((await findLyrics({ title: 'Djavan - Oceano', duration: 300 }, once)).id, 1);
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

test('LRCLIB sobrecarregado: espera e tenta mais uma vez', async () => {
  let n = 0;
  const busy = async () => (n++ ? { ok: true, status: 200, json: async () => [letra(1, 'Oceano', 'Djavan', 300)] } : { ok: false, status: 429, headers: new Headers({ 'retry-after': '0' }) });
  assert.equal((await findLyrics({ title: 'Djavan - Oceano', duration: 300 }, busy)).id, 1);
  assert.equal(n, 2);
});
