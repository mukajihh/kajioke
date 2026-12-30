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

/**
 * Leva o tempo dos trechos para a mesma linha escrita de outro jeito (spec 021: japonês → romaji).
 * @param {number[][]} map [[do caractere, até, do caractere na outra escrita, até], …], em ordem
 */
export function moveWords(words, map) {
  const place = (c, isEnd) => {
    let last = 0;
    for (const [from, to, x, y] of map) {
      if (y === x) continue; // espaço que sumiu
      if (c <= from) return isEnd ? last : x;
      if (c < to || (isEnd && c === to)) return x + (y - x) * (c - from) / (to - from);
      last = y;
    }
    return last;
  };
  return words.map(([start, end, from, to]) => [start, end, place(from, false), place(to, true)]);
}

/** Ponto da linha original que corresponde ao caractere `at` da linha convertida: as duas são pintadas juntas. */
export function originalAt(map, at) {
  let done = 0;
  for (const [from, to, x, y] of map) {
    if (y === x) { if (at >= x && at > 0) done = to; continue; } // sinal que sumiu na conversão
    if (at <= x) return done;
    if (at < y) return from + (to - from) * (at - x) / (y - x);
    done = to;
  }
  return done;
}

/** A linha como estava antes da conversão, com o mesmo tempo. */
export function originalLine({ original, words, ...line }) {
  if (!original) return words ? { ...line, words } : line;
  const back = original.map.map(([a, b, x, y]) => [x, y, a, b]).filter(([x, y]) => y > x);
  return { ...line, text: original.text, ...(words && { words: moveWords(words, back) }) };
}
