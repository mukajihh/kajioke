// Tempo de cada palavra da letra (spec 015). Lógica pura.
// Cada linha de `lyrics.synced` pode ter `words`: [[início, fim, do caractere, até o caractere], …].
// `lyrics.timing` diz de onde veio: 'words' (LRCLIB), 'voice' (faixa de voz) ou
// 'line' (a voz não bateu com a letra: a linha fica inteira em amarelo).
import { parse } from 'yaml';

/** Parte mínima das linhas que precisa concordar com o mesmo atraso para confiar na voz. */
export const MIN_AGREE = 0.6;
const LAST_WORD_MAX = 2; // s: limite da última palavra, porque o fim da linha pode incluir uma pausa

const round = (v) => Math.round(v * 1000) / 1000;

/** Palavra como o alinhador entende: só a-z e apóstrofo. Vazia se não sobrar nada (números, outros alfabetos). */
export function normWord(w) {
  return String(w).toLowerCase().replace(/’/g, "'").normalize('NFD').replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
}

/** Palavras de uma linha, com a posição no texto. */
export function wordsOf(text) {
  return [...String(text).matchAll(/\S+/g)].map((m) => ({ from: m.index, to: m.index + m[0].length, norm: normWord(m[0]) }));
}

/** Coloca o tempo por palavra do "lyricsfile" (YAML do LRCLIB) nas linhas. Devolve null se ele não tiver. */
export function addFileWords(synced, lyricsfile) {
  let lines;
  try { lines = parse(String(lyricsfile || ''))?.lines; } catch { return null; }
  if (!Array.isArray(lines)) return null;
  let found = 0;
  const out = synced.map((line) => {
    const src = lines.find((l) => Array.isArray(l?.words) && l.words.length
      && Math.abs(l.start_ms / 1000 - line.t) < 0.05 && String(l.text ?? '').trim() === line.text);
    const words = src && placeWords(line.text, src);
    if (!words) return line;
    found++;
    return { ...line, words };
  });
  return found ? out : null;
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
    if (!Number.isFinite(end)) end = Number.isFinite(lineEnd) ? Math.min(lineEnd / 1000, start + LAST_WORD_MAX) : start + 0.5;
    out.push([round(start), round(Math.max(start, end)), from, at]);
  }
  return out.length ? out : null;
}

/** Músicas separadas cuja letra ainda não tem tempo por palavra, na ordem em que vão tocar. */
export function voiceJobs(state) {
  const out = [];
  for (const it of [state?.player?.current, ...(state?.queue || [])]) {
    const l = it?.lyrics;
    if (it?.separate && l?.id != null && l.synced?.length && !l.timing) out.push({ videoId: it.video.videoId, lyrics: l });
  }
  return out;
}

/** O que o alinhador recebe: tempo e palavras de cada linha. Linhas com outro alfabeto vão vazias. */
export function alignInput(lyrics) {
  return {
    lyricsId: lyrics.id,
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
    if (!times?.length || times.length !== words.length) return { t, text: line.text };
    // A linha entra no máximo junto com a primeira palavra.
    return { t: Math.min(t, times[0][0]), text: line.text, words: words.map((w, k) => [times[k][0], times[k][1], w.from, w.to]) };
  });
  return { ...lyrics, synced: synced.sort((a, b) => a.t - b.t), timing: 'voice' };
}

/** Letra sem o tempo por palavra, que só a música atual da TV usa (o estado vai para todos os celulares). */
export function withoutWords(item) {
  if (!item?.lyrics?.synced?.some((l) => l.words)) return item;
  return { ...item, lyrics: { ...item.lyrics, synced: item.lyrics.synced.map(({ t, text }) => ({ t, text })) } };
}

/** `b` é a mesma letra que `a`, só que em outra versão? Duração parecida e a maioria das linhas igual. */
export function sameLyrics(a, b) {
  if (!a?.synced?.length || !b?.synced?.length || Math.abs((a.duration || 0) - (b.duration || 0)) > 3) return false;
  const key = (l) => wordsOf(l.text).map((w) => w.norm).join('');
  const have = new Set(b.synced.map(key));
  const lines = a.synced.map(key).filter(Boolean);
  return lines.length > 0 && lines.filter((k) => have.has(k)).length / lines.length >= 0.7;
}
