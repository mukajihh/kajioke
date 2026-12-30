import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alignInput, applyVoice, fileLines, normWord, sameLyrics, voiceJobs, withoutWords } from '../src/word-timing.js';
import { paintedUntil } from '../src/lyrics-paint.js';

const FILE = `version: '1.0'
lines:
  - text: Olá, meu bem
    start_ms: 1000
    end_ms: 9000
    words:
      - { text: 'Olá, ', start_ms: 1000 }
      - { text: 'meu ', start_ms: 1500 }
      - { text: bem, start_ms: 2000 }
`;

test('lyricsfile: vale o arquivo, mesmo com linhas e tempos diferentes do LRC, e as pausas do LRC ficam', () => {
  const synced = [{ t: 0, text: '' }, { t: 1.4, text: 'Ola meu' }, { t: 1.8, text: '' }, { t: 2.2, text: 'bem' }, { t: 9, text: '' }];
  assert.deepEqual(fileLines(synced, FILE), [
    { t: 0, text: '' },
    { t: 1, text: 'Olá, meu bem', words: [[1, 1.5, 0, 4], [1.5, 2, 5, 8], [2, 4, 9, 12]] }, // última palavra: no máximo 2 s
    { t: 9, text: '' },
  ]);
});

test('lyricsfile inválido, sem palavras ou com poucas linhas com palavras: null', () => {
  const poucas = `${FILE}  - { text: sem palavras, start_ms: 10000 }\n`;
  for (const f of [undefined, '', 'a: [', 'lines: 3', 'lines:\n  - {text: oi, start_ms: 1}\n', poucas]) assert.equal(fileLines([], f), null);
});

test('paintedUntil avança dentro da palavra, espera na pausa e volta se o tempo voltar', () => {
  const words = [[1, 2, 0, 4], [3, 4, 5, 8]];
  assert.equal(paintedUntil(words, 0.5), 0);
  assert.equal(paintedUntil(words, 1.5), 2);
  assert.equal(paintedUntil(words, 2.5), 4);
  assert.equal(paintedUntil(words, 3.5), 6.5);
  assert.equal(paintedUntil(words, 9), 8);
  assert.equal(paintedUntil(words, 1), 0);
  assert.equal(paintedUntil([], 1), 0);
});

test('normWord tira acento e pontuação e esvazia o que o alinhador não lê', () => {
  assert.equal(normWord('Coração,'), 'coracao');
  assert.equal(normWord('Don’t'), "don't");
  assert.equal(normWord("'cause"), 'cause');
  assert.equal(normWord('24'), '');
  assert.equal(normWord('방탄'), '');
});

const lyrics = { id: 7, duration: 200, plain: '', synced: [{ t: 1, text: 'Só 2 vezes' }, { t: 5, text: '' }, { t: 6, text: 'Então vem' }] };

test('alignInput manda só o que o alinhador lê', () => {
  assert.deepEqual(alignInput(lyrics), { lyricsId: 7, lines: [{ t: 1, words: ['so', 'vezes'] }, { t: 5, words: [] }, { t: 6, words: ['entao', 'vem'] }] });
  assert.deepEqual(alignInput({ id: 1, synced: [{ t: 0, text: '나는 너를 love' }] }).lines[0].words, []);
});

test('applyVoice corrige o atraso e marca as palavras no texto original', () => {
  const out = applyVoice(lyrics, { shift: 0.5, agree: 0.9, lines: [[[1.4, 1.6], [2, 3]], null, null] });
  assert.equal(out.timing, 'voice');
  assert.deepEqual(out.synced, [
    { t: 1.4, text: 'Só 2 vezes', words: [[1.4, 1.6, 0, 2], [2, 3, 5, 10]] },
    { t: 5.5, text: '' },
    { t: 6.5, text: 'Então vem' },
  ]);
});

test('applyVoice: quando a voz não bate com a letra, tudo fica como antes', () => {
  const out = applyVoice(lyrics, { shift: -158, agree: 0.08, lines: [null, null, null] });
  assert.equal(out.timing, 'line');
  assert.deepEqual(out.synced, lyrics.synced);
  assert.equal(applyVoice(lyrics, null).timing, 'line');
});

test('voiceJobs: só músicas separadas, com letra sincronizada e sem tempo por palavra', () => {
  const it = (id, l, sound = 'band') => ({ sound, video: { videoId: id.repeat(11) }, lyrics: l });
  const jobs = voiceJobs({ player: { current: it('a', lyrics) }, queue: [it('b', lyrics, 'original'), it('c', { ...lyrics, timing: 'words' }), it('d', null), it('e', { ...lyrics, synced: [] }), it('f', lyrics, 'choir')] });
  assert.deepEqual(jobs.map((j) => j.stem), ['aaaaaaaaaaa', 'fffffffffff~coro']);
});

test('withoutWords não mexe no item original', () => {
  const item = { id: 'x', lyrics: { id: 1, timing: 'words', synced: [{ t: 1, text: 'a', words: [[1, 2, 0, 1]] }] } };
  assert.deepEqual(withoutWords(item).lyrics.synced, [{ t: 1, text: 'a' }]);
  assert.ok(item.lyrics.synced[0].words);
  assert.equal(withoutWords(null), null);
});

test('sameLyrics exige duração parecida e a maioria das linhas igual', () => {
  assert.equal(sameLyrics(lyrics, { ...lyrics, id: 8 }), true);
  assert.equal(sameLyrics(lyrics, { ...lyrics, duration: 260 }), false);
  assert.equal(sameLyrics(lyrics, { ...lyrics, synced: [{ t: 1, text: 'outra' }] }), false);
});

test('trecho sem espaços: a frase japonesa vai até o fim da linha, e uma palavra só continua com o limite de 2 s', () => {
  const file = (text) => `lines:\n  - text: ${text}\n    start_ms: 1000\n    end_ms: 6000\n    words:\n      - {text: ${text}, start_ms: 1000}\n`;
  const end = (text) => fileLines([], file(text))[0].words[0][1];
  assert.equal(end('夢ならばどれほどよかったでしょう'), 6);
  assert.equal(end('사랑해요'), 4.2);
  assert.equal(end('愛'), 3);
  assert.equal(end('love'), 3);
});
