// Tempo de cada palavra da letra (spec 015). Lógica pura.
// Cada linha de `lyrics.synced` pode ter `words`: [[início, fim, do caractere, até o caractere], …].
// `lyrics.timing` diz de onde veio: 'words' (LRCLIB), 'voice' (faixa de voz) ou
// 'line' (a voz não bateu com a letra: a linha fica inteira em amarelo).
import { parse } from 'yaml';
import { prepareOrder } from './away.js';
import { stemKey } from './stem-models.js';

/** Parte mínima das linhas que precisa concordar com o mesmo atraso para confiar na voz. */
export const MIN_AGREE = 0.6;
/** Parte mínima das linhas do arquivo do LRCLIB que precisa ter tempo por palavra. */
const MIN_FILE_WORDS = 0.8;
const LAST_WORD_MAX = 2; // s: limite da última palavra, porque o fim da linha pode incluir uma pausa

const SYLLABLE_MAX = 0.8; // s: num trecho longo, quanto cada sílaba pode durar no máximo

const round = (v) => Math.round(v * 1000) / 1000;

/** Palavra como o alinhador entende: só a-z e apóstrofo. Vazia se não sobrar nada (números, outros alfabetos). */
export function normWord(w) {
  return String(w).toLowerCase().replace(/’/g, "'").normalize('NFD').replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
}

/** Palavras de uma linha, com a posição no texto. */
export function wordsOf(text) {
  return [...String(text).matchAll(/\S+/g)].map((m) => ({ from: m.index, to: m.index + m[0].length, norm: normWord(m[0]) }));
}

/**
 * Linhas com tempo por palavra a partir do "lyricsfile" (YAML do LRCLIB).
 * Ele costuma dividir e marcar as linhas de outro jeito que o LRC, então vale o arquivo inteiro;
 * do LRC ficam só as pausas (linhas vazias). Devolve null se faltar tempo em muitas linhas.
 */
export function fileLines(synced, lyricsfile) {
  let raw;
  try { raw = parse(String(lyricsfile || ''))?.lines; } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const lines = [];
  for (const l of raw) {
    const text = String(l?.text ?? '').trim();
    if (!text || !Number.isFinite(l.start_ms)) continue;
    const words = Array.isArray(l.words) ? placeWords(text, l) : null;
    // A linha entra no máximo junto com a primeira palavra.
    lines.push({ t: round(Math.min(l.start_ms / 1000, words?.[0][0] ?? Infinity)), text, ...(words && { words }) });
  }
  if (!lines.length || lines.filter((l) => l.words).length / lines.length < MIN_FILE_WORDS) return null;
  lines.sort((x, y) => x.t - y.t);
  const sung = lines.map((l) => [l.t, l.words ? l.words.at(-1)[1] : l.t + LAST_WORD_MAX]);
  const pauses = synced.filter((p) => !p.text && !sung.some(([start, end]) => p.t >= start - 0.5 && p.t < end));
  return [...lines, ...pauses].sort((x, y) => x.t - y.t);
}

/**
 * Limite do último trecho da linha. O japonês não tem espaços, então o arquivo marca a frase inteira
 * como um trecho só, e 2 s seriam pouco. Cada kana ou hangul conta uma sílaba, e cada kanji, duas.
 */
function lastWordMax(s) {
  let n = 0;
  for (const c of s) n += /\p{sc=Han}/u.test(c) ? 2 : /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(c) ? 1 : 0;
  return Math.max(LAST_WORD_MAX, n * SYLLABLE_MAX);
}

function placeWords(text, { words, end_ms: lineEnd }) {
  const out = [];
  let at = 0;
  for (const [i, w] of words.entries()) {
    const s = String(w?.text ?? '').trim();
    if (!s) continue;
    const from = text.indexOf(s, at);
    const start = w.start_ms / 1000;
    if (from < 0 || !Number.isFinite(start)) return null;
    at = from + s.length;
    const next = words[i + 1]?.start_ms / 1000;
    let end = Number.isFinite(w.end_ms) ? w.end_ms / 1000 : next;
    if (!Number.isFinite(end)) end = Number.isFinite(lineEnd) ? Math.min(lineEnd / 1000, start + lastWordMax(s)) : start + 0.5;
    out.push([round(start), round(Math.max(start, end)), from, at]);
  }
  return out.length ? out : null;
}

/** Músicas separadas cuja letra ainda não tem tempo por palavra, na ordem em que vão tocar. */
export function voiceJobs(state) {
  const out = [];
  for (const it of prepareOrder(state)) {
    const l = it?.lyrics;
    const stem = stemKey(it.video?.videoId, it.sound);
    if (stem && l?.id != null && l.synced?.length && !l.timing) out.push({ videoId: it.video.videoId, stem, lyrics: l });
  }
  return out;
}

/** A letra convertida para romaji (spec 021) não aproveita o tempo procurado com o texto em japonês. */
export const alignId = (lyrics) => (lyrics.romaji ? `${lyrics.id}:romaji` : lyrics.id);

/** O que o alinhador recebe: tempo e palavras de cada linha. Linhas com outro alfabeto vão vazias. */
export function alignInput(lyrics) {
  return {
    lyricsId: alignId(lyrics),
    lines: lyrics.synced.map(({ t, text }) => {
      const words = wordsOf(text).map((w) => w.norm);
      const usable = words.filter(Boolean).length;
      return { t, words: usable * 2 >= words.length ? words.filter(Boolean) : [] };
    }),
  };
}

/**
 * Aplica o que foi achado na voz. As linhas também são corrigidas pelo atraso entre a letra e o vídeo.
 * @param {{shift: number, agree: number, lines: ([number, number][] | null)[]}} found
 */
export function applyVoice(lyrics, found) {
  if (!(found?.agree >= MIN_AGREE) || found.lines?.length !== lyrics.synced.length) return { ...lyrics, timing: 'line' };
  const synced = lyrics.synced.map((line, i) => {
    const t = Math.max(0, round(line.t + found.shift));
    const times = found.lines[i];
    const words = wordsOf(line.text).filter((w) => w.norm);
    if (!times?.length || times.length !== words.length) return { ...line, t };
    // A linha entra no máximo junto com a primeira palavra.
    return { ...line, t: Math.min(t, times[0][0]), words: words.map((w, k) => [times[k][0], times[k][1], w.from, w.to]) };
  });
  return { ...lyrics, synced: synced.sort((a, b) => a.t - b.t), timing: 'voice' };
}

/** Letra sem o tempo por palavra nem o original em japonês, que só a música atual da TV usa (o estado vai para todos os celulares). */
export function withoutWords(item) {
  if (!item?.lyrics?.synced?.some((l) => l.words || l.original) && !item?.lyrics?.plainOriginal) return item;
  const { plainOriginal, ...lyrics } = item.lyrics;
  return { ...item, lyrics: { ...lyrics, synced: lyrics.synced.map(({ t, text }) => ({ t, text })) } };
}

/** `b` é a mesma letra que `a`, só que em outra versão? Duração parecida e a maioria das linhas igual. */
export function sameLyrics(a, b) {
  if (!a?.synced?.length || !b?.synced?.length || Math.abs((a.duration || 0) - (b.duration || 0)) > 3) return false;
  const key = (l) => wordsOf(l.text).map((w) => w.norm).join('');
  const have = new Set(b.synced.map(key));
  const lines = a.synced.map(key).filter(Boolean);
  return lines.length > 0 && lines.filter((k) => have.has(k)).length / lines.length >= 0.7;
}
