import { test } from 'node:test';
import assert from 'node:assert/strict';
import kuromoji from 'kuromoji';
import { fileURLToPath } from 'node:url';
import { kanaToRomaji, romanizeLine, romanizeLyrics, needsRomaji, scriptOf } from '../src/romaji.js';
import { romanizeHangul } from '../src/hangul.js';
import { originalAt, originalLine } from '../src/lyrics-paint.js';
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

test('só converte japonês e coreano', () => {
  assert.equal(scriptOf(['夜の町', '星', 'oh yeah']), 'ja');
  assert.equal(scriptOf(['사랑해 baby', 'oh yeah', '夜の町', '너와 나']), 'ko');
  assert.equal(scriptOf(['我爱你', '你好吗', '月亮', '美の店']), null);
  assert.equal(scriptOf(['Olá', '']), null);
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
  assert.equal(l.plainOriginal, song().plain);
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
  assert.equal(out.synced[0].original.text, '二人で歌った 夏の夜');
  assert.equal(originalLine(out.synced[0]).words.at(-1)[3], 10);
});

test('os celulares não recebem o original', () => {
  const { lyrics } = withoutWords({ id: 'a', lyrics: romanizeLyrics(song(), tokenize) });
  assert.deepEqual(lyrics.synced[0], { t: 1, text: 'futari de utatta natsu no yoru' });
  assert.equal(lyrics.plainOriginal, undefined);
  assert.equal(lyrics.romaji, 'ja');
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

test('coreano: as sílabas mudam de som juntas', () => {
  for (const [hangul, romaji] of Object.entries({ 사랑해: 'saranghae', 좋아: 'joa', 독립: 'dongnip', 신라: 'silla', 같이: 'gachi', 많아: 'mana', 싫어: 'sireo',
    읽어: 'ilgeo', 없어: 'eopseo', 좋다: 'jota', 축하: 'chuka', 감사합니다: 'gamsahamnida', 종로: 'jongno', 괜찮아: 'gwaenchana', 있어: 'isseo', 못해: 'motae',
    별내: 'byeollae', 닫히다: 'dachida', 끝나: 'kkeunna', 않는: 'anneun', 한국말: 'hangungmal', 영원히: 'yeongwonhi' })) {
    assert.equal(romanizeHangul(hangul).join(''), romaji);
  }
});

test('letra coreana mantém o tempo, o original e o inglês, sem usar o dicionário', async () => {
  const line1 = { t: 1, text: '너를 사랑해 baby', words: [[1, 2, 0, 2], [2, 3, 3, 6], [3, 4, 7, 11]] };
  const l = await romanize({ id: 2, track: 'x', timing: 'words', plain: '', synced: [line1, { t: 5, text: '夜 나는' }] });
  assert.equal(l.romaji, 'ko');
  assert.equal(l.synced[0].text, 'neoreul saranghae baby');
  assert.deepEqual(l.synced[0].words.map(([, , a, b]) => l.synced[0].text.slice(a, b)), ['neoreul', 'saranghae', 'baby']);
  assert.deepEqual(originalLine(l.synced[0]), line1);
  assert.equal(l.synced[1].text, '夜 naneun');
});

test('o original pequeno é pintado junto com a linha convertida', () => {
  const map = [[0, 1, 0, 4], [1, 2, 5, 7], [2, 3, 7, 7], [3, 5, 8, 12]]; // o terceiro sinal some na conversão
  assert.equal(originalAt(map, 0), 0);
  assert.equal(originalAt(map, 2), 0.5);
  assert.equal(originalAt(map, 4.5), 1);
  assert.equal(originalAt(map, 6), 1.5);
  assert.equal(originalAt(map, 10), 4);
  assert.equal(originalAt(map, 12), 5);
});
