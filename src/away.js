// Quem está ausente (spec 022). Puro: roda no Node e no navegador (celular e TV).
import { plain } from './title.js';

/** O mesmo nome, sem diferenciar maiúsculas, acentos e espaços sobrando. Nome vazio não é de ninguém. */
export function sameSinger(a, b) {
  return plain(a) !== '' && plain(a) === plain(b);
}

/** @param {{away?: {singer: string, since: number}[]}} state */
export function isAway(state, singer) {
  return (state?.away || []).some((f) => sameSinger(f.singer, singer));
}

/** As músicas que vão tocar, na ordem: a fila sem quem está ausente. */
export function activeQueue(state) {
  return (state?.queue || []).filter((i) => !isAway(state, i.singer));
}

/** Posição, na fila inteira, da próxima música a tocar. -1 = ninguém para cantar agora. */
export function nextIndex(state) {
  return (state?.queue || []).findIndex((i) => !isAway(state, i.singer));
}

/** Ordem de preparo: a atual, as que vão tocar e, por último, as de quem está ausente. */
export function prepareOrder(state) {
  const away = (state?.queue || []).filter((i) => isAway(state, i.singer));
  return [state?.player?.current, ...activeQueue(state), ...away].filter(Boolean);
}

/** Lista nova de ausentes, com ou sem esta pessoa. */
export function setAway(list, singer, on, now = Date.now()) {
  const others = (list || []).filter((f) => !sameSinger(f.singer, singer));
  if (!on) return others;
  return others.length < (list || []).length ? list : [...others, { singer, since: now }];
}

/** Só quem tem música na fila. Usado ao abrir o Kajiokê, para uma festa não herdar os ausentes da outra. */
export function pruneAway(list, queue) {
  return (Array.isArray(list) ? list : []).filter((f) => queue.some((i) => sameSinger(i.singer, f?.singer)));
}
