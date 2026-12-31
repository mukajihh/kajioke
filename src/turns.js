// Limite de músicas por pessoa e revezamento (spec 024). Puro: roda no Node e no navegador.
import { sameSinger } from './away.js';

const PARTY_MS = 12 * 3600 * 1000; // quem cantou antes disso cantou em outra festa

const waiting = (state, singer) => (state?.queue || []).filter((i) => sameSinger(i.singer, singer)).length;

/** Por que esta pessoa não pode colocar outra música agora; '' = pode. A música que está tocando não conta. */
export function limitReason(state, singer, limit) {
  if (limit == null) return '';
  if (limit === 0) return 'A fila está fechada: não entram mais músicas nesta festa';
  const n = waiting(state, singer);
  return n < limit ? '' : `${singer} já tem ${n === 1 ? '1 música' : `${n} músicas`} na fila. O limite é ${limit} por pessoa`;
}

/** Quantas vezes a pessoa já cantou nesta festa, com a de agora. */
function sung(state, singer, now) {
  const past = (state?.history || []).filter((h) => now - (h.playedAt || 0) < PARTY_MS && sameSinger(h.singer, singer)).length;
  return past + (sameSinger(state?.player?.current?.singer, singer) ? 1 : 0);
}

/**
 * Lugar de uma música nova na fila. Com revezamento, ela vai para depois das que têm rodada igual ou menor:
 * a rodada é quantas a pessoa já cantou mais quantas dela esperam antes. A ordem mudada à mão fica como está.
 */
export function placeFor(state, singer, rotate, now = Date.now()) {
  const queue = state?.queue || [];
  if (!rotate) return queue.length;
  const mine = sung(state, singer, now) + waiting(state, singer);
  let at = 0;
  queue.forEach((item, i) => {
    const round = sung(state, item.singer, now) + waiting({ queue: queue.slice(0, i) }, item.singer);
    if (round <= mine) at = i + 1;
  });
  return at;
}
