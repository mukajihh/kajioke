import { test } from 'node:test';
import assert from 'node:assert/strict';
import kuromoji from 'kuromoji';
import { fileURLToPath } from 'node:url';
import { kanaToRomaji, romanizeLine, romanizeLyrics, needsRomaji, isJapanese } from '../src/romaji.js';
import { originalLine } from '../src/lyrics-paint.js';
import { alignInput, applyVoice, withoutWords } from '../src/word-timing.js';
import { tokensOf } from '../src/romaji-worker.js';
import { romanize } from '../src/romaji-service.js';
import { applyStyleChange, DEFAULT_STYLE } from '../src/lyrics-style.js';

const dicPath = fileURLToPath(new URL('../node_modules/kuromoji/dict', import.meta.url));
const tokenize = tokensOf(await new Promise((ok, fail) => { kuromoji.builder({ dicPath }).build((e, t) => (e ? fail(e) : ok(t))); }));
const line = (s) => romanizeLine(s, tokenize).text;

test('kana vira romaji como em letra de música', () => {
  for (const [kana, romaji] of [['キョウ', 'kyou'], ['イッタ', 'itta'], ['マッチャ', 'matcha'], ['コンヤ', "kon'ya"], ['コンナ', 'konna'], ['シャシン', 'shashin'],
    ['ジュウ', 'juu'], ['ラーメン', 'raamen'], ['ファイト', 'faito'], ['パーティー', 'paatii'], ['ウィ', 'wi'], ['チェリー', 'cherii'], ['ひらがな', 'hiragana'], ['ヴァ', 'va']]) {
    assert.equal(kanaToRomaji(kana), romaji);
  }
});

test('linha com kanji, partícula e verbo', () => {
  assert.equal(line('今日は君へ手紙を書いた'), 'kyou wa kimi e tegami o kaita');
  assert.equal(line('学校へ行きたくなかった'), 'gakkou e ikitaku nakatta');
  assert.equal(line('彼女は笑っていた'), 'kanojo wa waratte ita');
});

test('leituras que o dicionário erra', () => {
  assert.equal(line('二人で行った'), 'futari de itta');
  assert.equal(line('二人でどんな'), 'futari de donna');
  assert.equal(line('2人の夜'), 'futari no yoru');
  assert.equal(line('何度も'), 'nando mo');
  assert.equal(line('何も'), 'nani mo');
});

test('inglês, pontuação e espaço no meio do japonês ficam no lugar', () => {
  assert.equal(line("Don't stop 歌おう、Baby!"), "Don't stop utaou, Baby!");
  assert.equal(line('夜　空'), 'yoru sora');
  assert.equal(line('「夢」なんて'), '"yume" nante');
  assert.equal(line('君の「夢」、'), 'kimi no "yume",');
  assert.equal(line('Only English'), 'Only English');
});

test('só converte japonês', () => {
  assert.ok(isJapanese(['夜の町', '星', 'oh yeah']));
  assert.ok(!isJapanese(['我爱你', '你好吗', '月亮', '美の店']));
  assert.ok(!isJapanese(['안녕하세요', 'Olá']));
  assert.ok(!needsRomaji(null));
  assert.ok(!needsRomaji({ synced: [], plain: 'Olá' }));
});

const song = () => ({ id: 1, track: 'x', timing: 'words', plain: '二人で歌った\nLa la', synced: [
  { t: 1, text: '二人で歌った 夏の夜', words: [[1, 2, 0, 6], [2, 3, 7, 10]] }, { t: 4, text: '' }, { t: 5, text: 'La la', words: [[5, 6, 0, 2], [6, 7, 3, 5]] }] });

test('o tempo de cada trecho acompanha o romaji e volta para o original', () => {
  const l = romanizeLyrics(song(), tokenize);
  const [a, pause, la] = l.synced;
  assert.equal(a.text, 'futari de utatta natsu no yoru');
  assert.deepEqual(a.words.map(([, , from, to]) => a.text.slice(from, to)), ['futari de utatta', 'natsu no yoru']);
  assert.deepEqual([pause, la], song().synced.slice(1));
  assert.deepEqual(originalLine(a), song().synced[0]);
  assert.equal(l.plain, 'futari de utatta\nLa la');
  assert.equal(l.plainJa, song().plain);
  assert.equal(romanizeLyrics(l, tokenize), l); // já convertida
});

test('a voz passa a achar as palavras, e o original continua na linha', () => {
  const { synced, ...rest } = song();
  const l = romanizeLyrics({ ...rest, timing: 'line', synced: synced.map(({ t, text }) => ({ t, text })) }, tokenize);
  assert.equal(l.timing, undefined);
  const input = alignInput(l);
  assert.equal(input.lyricsId, '1:romaji');
  assert.deepEqual(input.lines[0].words, ['futari', 'de', 'utatta', 'natsu', 'no', 'yoru']);
  const times = input.lines.map(({ t, words }) => words.map((_, i) => [t + i / 10, t + i / 10 + 0.1]));
  const out = applyVoice(l, { shift: 0, agree: 1, lines: times });
  assert.equal(out.synced[0].ja.text, '二人で歌った 夏の夜');
  assert.equal(originalLine(out.synced[0]).words.at(-1)[3], 10);
});

test('os celulares não recebem o original', () => {
  const { lyrics } = withoutWords({ id: 'a', lyrics: romanizeLyrics(song(), tokenize) });
  assert.deepEqual(lyrics.synced[0], { t: 1, text: 'futari de utatta natsu no yoru' });
  assert.equal(lyrics.plainJa, undefined);
  assert.equal(lyrics.romaji, true);
});

test('a conversão roda em outra thread', async () => {
  const l = await romanize(song());
  assert.equal(l.synced[0].text, 'futari de utatta natsu no yoru');
  const pt = { plain: 'Olá', synced: [] };
  assert.equal(await romanize(pt), pt);
});

test('romaji ligado por padrão; dá para desligar', () => {
  assert.equal(DEFAULT_STYLE.romaji, true);
  assert.equal(applyStyleChange(DEFAULT_STYLE, { romaji: 'toggle' }).romaji, false);
  assert.equal(applyStyleChange(DEFAULT_STYLE, { romaji: false }).romaji, false);
});
