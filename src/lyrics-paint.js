// Pintura da linha da letra (spec 015). Módulo puro, usado também pelo navegador da TV.

/**
 * Até que caractere a linha já foi cantada no tempo t (pode ser fração: no meio de uma letra).
 * @param {[number, number, number, number][]} words [início, fim, do caractere, até o caractere], em ordem
 */
export function paintedUntil(words, t) {
  let at = 0;
  for (const [start, end, from, to] of words || []) {
    if (t < start) break;
    at = from + (to - from) * Math.min(1, (t - start) / Math.max(0.05, end - start));
  }
  return at;
}
