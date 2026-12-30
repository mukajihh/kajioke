// Letra japonesa ou coreana em alfabeto ocidental (spec 021). Lógica pura: quem separa as palavras é passado de fora.
import { moveWords } from './lyrics-paint.js';
import { HANGUL, romanizeHangul } from './hangul.js';

// Cada linha convertida guarda o original em `original`: { text, map }, com `map` = [[do caractere, até, do romaji, até], …].

const SYLLABLES = new Map(`アa イi ウu エe オo カka キki クku ケke コko サsa シshi スsu セse ソso タta チchi ツtsu テte トto ナna ニni ヌnu ネne ノno
ハha ヒhi フfu ヘhe ホho マma ミmi ムmu メme モmo ヤya ユyu ヨyo ラra リri ルru レre ロro ワwa ヰi ヱe ヲo ンn ガga ギgi グgu ゲge ゴgo ザza ジji ズzu ゼze ゾzo
ダda ヂji ヅzu デde ドdo バba ビbi ブbu ベbe ボbo パpa ピpi プpu ペpe ポpo ヴvu ァa ィi ゥu ェe ォo ャya ュyu ョyo ヮwa ヵka ヶke`.split(/\s+/).map((s) => [s[0], s.slice(1)]));

const toKatakana = (s) => String(s).normalize('NFC').replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** Kana → romaji como se escreve em letra de música: "キョウ" → "kyou", "イッタ" → "itta", "コンヤ" → "kon'ya". */
export function kanaToRomaji(kana) {
  const k = toKatakana(kana);
  let out = '';
  let double = false;
  for (let i = 0; i < k.length; i++) {
    const c = k[i];
    if (c === 'ッ') { double = true; continue; }
    if (c === 'ー') { out += /[aiueo]$/.exec(out)?.[0] || ''; continue; }
    let r = SYLLABLES.get(c);
    if (r === undefined) { double = false; out += c; continue; }
    const small = SYLLABLES.get(k[i + 1]);
    if (/[ャュョ]/.test(k[i + 1]) && /.i$/.test(r)) {
      r = r.slice(0, -1) + (/^(sh|ch|j)i$/.test(r) ? small[1] : small);
      i++;
    } else if (/[ァィゥェォ]/.test(k[i + 1]) && /^(u|fu|vu|tsu|te|de|to|do|shi|chi|ji)$/.test(r)) { // ファ, ティ, ウィ, チェ
      r = (r === 'u' ? 'w' : r.slice(0, -1)) + small;
      i++;
    }
    if (double) { r = doubled(r); double = false; }
    if (/n$/.test(out) && k[i - 1] === 'ン' && /^[aiueoy]/.test(r)) out += "'";
    out += r;
  }
  return out;
}
const doubled = (r) => (r.startsWith('ch') ? 't' : /^[aiueon]/.test(r) ? '' : r[0]) + r;

// Leituras que o dicionário costuma errar em música. Só entram as que quase sempre valem.
const READINGS = new Map(Object.entries({
  一人: 'ヒトリ', 二人: 'フタリ', '1人': 'ヒトリ', '2人': 'フタリ', 私: 'ワタシ', 身体: 'カラダ', 明日: 'アシタ', 出口: 'デグチ',
  良い: 'イイ', 気持ち良い: 'キモチイイ', 行っ: 'イッ', 狂う: 'クルウ', 歪ん: 'ユガン', 仕組ん: 'シクン', 抱い: 'ダイ', 抱く: 'ダク', 抱き: 'ダキ',
  廻る: 'マワル', 廻っ: 'マワッ', 戯言: 'ザレゴト', 昏: 'クラ', 焚: 'タ', 怨: 'ウラ', 肚: 'ハラ',
}));
const NAN = /^(で|だ|て|の|な|とか|度|年|回|時|億|千|万|個|百|十)/;

/** Corrige a leitura das palavras de um trecho e junta "二" + "人". */
function fixReadings(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = { ...tokens[i] };
    const next = tokens[i + 1];
    if (next?.text === '人' && READINGS.has(`${t.text}人`)) { t.text += '人'; i++; }
    if (READINGS.has(t.text)) t.kana = READINGS.get(t.text);
    else if (t.text === '何' && next && NAN.test(next.text)) t.kana = 'ナン';
    out.push(t);
  }
  return out;
}

/** Palavra que se canta grudada na anterior: "書い" + "た" → "kaita". */
const joins = (t, before) => (t.pos === '助動詞' && !/^(だ|で$|な|です|でし)/.test(t.text))
  || (t.pos === '助詞' && t.detail === '接続助詞' && /^(て|で|ば|ちゃ|じゃ)$/.test(t.text) && /動詞|形容詞/.test(before.pos))
  || (t.detail === '非自立' && /^[てで]/.test(t.text)) // 怯え + てる
  || t.detail === '接尾';

const CONVERTIBLE = /[12１２]人|[\uac00-\ud7a3]+|[\u3041-\u3096\u309d\u309e\u30a1-\u30fa\u30fc-\u30fe\u3005\u3400-\u4dbf\u4e00-\u9fff]+/g;
const KANA = /[\u3041-\u3096\u30a1-\u30fa]/;
const CJK = /[\u3041-\u3096\u30a1-\u30fa\u3400-\u4dbf\u4e00-\u9fff]/;
const PUNCTUATION = { '、': ', ', '。': '. ', '「': '"', '」': '" ', '『': '"', '』': '" ', '・': ' ', '〜': '~', '…': '...' };

/**
 * Converte uma linha. O que não é japonês nem coreano fica como está.
 * @param {(text: string) => {text: string, kana: string, pos: string, detail: string}[]} tokenize
 * @returns {{text: string, map: number[][]}}
 */
export function romanizeLine(line, tokenize) {
  const pieces = []; // { from, to, out, glue }
  let at = 0;
  const other = (to) => {
    for (; at < to; at++) {
      let out = PUNCTUATION[line[at]] ?? line[at].normalize('NFKC');
      if (/[、。！？」』!?.,]/.test(line[at + 1] || '')) out = out.trimEnd() || out; // 」、 → ",
      pieces.push({ from: at, to: at + 1, out });
    }
  };
  for (const m of line.matchAll(CONVERTIBLE)) {
    other(m.index);
    if (HANGUL.test(m[0])) {
      for (const [i, out] of romanizeHangul(m[0]).entries()) pieces.push({ from: at, to: ++at, out, glue: i > 0, word: true });
      continue;
    }
    if (!tokenize) continue; // japonês solto numa letra coreana: fica como está
    const tokens = fixReadings(tokenize(m[0]));
    let double = false;
    tokens.forEach((t, i) => {
      let out = kanaToRomaji(t.kana);
      if (double) out = doubled(out);
      pieces.push({ from: at, to: at + t.text.length, out, glue: double || (i > 0 && joins(t, tokens[i - 1])), word: true });
      at += t.text.length;
      double = /[ッっ]$/.test(t.kana) && i < tokens.length - 1;
    });
    at = m.index + m[0].length;
  }
  other(line.length);

  let text = '';
  const map = [];
  for (const [i, p] of pieces.entries()) {
    const before = pieces[i - 1];
    const edge = before && (p.word ? /[\p{L}\p{N},.!?)]$/u.test(text) : before.word && /^[\p{L}\p{N}("]/u.test(p.out) && !/[」』]/.test(line[p.from]));
    if (edge && !(p.word && before.word && p.glue)) text += ' ';
    let { out } = p;
    if (out === ' ' && (!text || /\s$/.test(text))) out = '';
    map.push([p.from, p.to, text.length, text.length + out.length]);
    text += out;
  }
  const end = text.trimEnd().length;
  return { text: text.slice(0, end), map: map.map(([a, b, x, y]) => [a, b, Math.min(x, end), Math.min(y, end)]) };
}

/** 'ja', 'ko' ou null. Só ideogramas pode ser chinês, que às vezes usa um "の" solto. */
export function scriptOf(texts) {
  const cjk = texts.filter((t) => CJK.test(t));
  const kana = cjk.filter((t) => KANA.test(t)).length;
  const hangul = texts.filter((t) => HANGUL.test(t)).length;
  if (hangul > kana) return 'ko';
  return kana > 0 && kana / cjk.length >= 0.3 ? 'ja' : null;
}

const textsOf = (l) => (l?.synced?.length ? l.synced.map((x) => x.text) : String(l?.plain || '').split('\n'));

/** Idioma da letra que ainda precisa ser convertida, ou null. */
export const needsRomaji = (lyrics) => (!lyrics || lyrics.romaji ? null : scriptOf(textsOf(lyrics)));

const has = (text) => CJK.test(text) || HANGUL.test(text);

/** Letra inteira em romaji, com o tempo de cada trecho. O original fica em `original` (linhas) e `plainOriginal`. */
export function romanizeLyrics(lyrics, tokenize) {
  const script = needsRomaji(lyrics);
  if (!script) return lyrics;
  const { timing, ...rest } = lyrics;
  return {
    ...rest,
    ...(timing && timing !== 'line' && { timing }), // 'line' = a voz não bateu com o original; com o romaji ela pode bater
    romaji: script,
    synced: (lyrics.synced || []).map((line) => {
      if (!has(line.text)) return line;
      const { text, map } = romanizeLine(line.text, tokenize);
      return { ...line, text, ...(line.words && { words: moveWords(line.words, map) }), original: { text: line.text, map } };
    }),
    plain: String(lyrics.plain || '').split('\n').map((l) => (has(l) ? romanizeLine(l, tokenize).text : l)).join('\n'),
    plainOriginal: lyrics.plain || '',
  };
}
