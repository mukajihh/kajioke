// Tempo estimado até cada item da fila começar. Puro: roda no Node (testes) e no navegador (TV).
import { plain } from './title.js';

export const DEFAULT_DURATION = 240; // link colado sem duração conhecida
export const TRANSITION = 5;         // tela "Próxima música" entre vídeos

const dur = (item) => (item?.video?.duration > 0 ? item.video.duration : DEFAULT_DURATION);

/**
 * @param {{queue: object[], player: {current: object|null}}} state
 * @param {number} position posição atual (s) da música tocando
 * @returns {number[]} segundos até cada item de `state.queue` começar
 */
export function etaList(state, position = 0) {
  const cur = state?.player?.current;
  let t = cur ? Math.max(0, dur(cur) - (Number(position) || 0)) + TRANSITION : 0;
  return (state?.queue || []).map((item) => {
    const start = t;
    t += dur(item) + TRANSITION;
    return start;
  });
}

/** Segundos até começar uma música que entrasse agora no fim da fila (spec 012). */
export function queueEnd(state, position = 0) {
  return etaList({ player: state?.player, queue: [...(state?.queue || []), {}] }, position).at(-1);
}

/** O mesmo nome, sem diferenciar maiúsculas, acentos e espaços sobrando. Nome vazio não é de ninguém. */
export function sameSinger(a, b) {
  return plain(a) !== '' && plain(a) === plain(b);
}

/**
 * Próxima vez de uma pessoa (spec 012).
 * @returns {{item: object, index: number, seconds: number}|null} index 0 = é a próxima; -1 = está cantando agora
 */
export function nextTurn(state, singer, position = 0) {
  const current = state?.player?.current;
  if (current && sameSinger(current.singer, singer)) return { item: current, index: -1, seconds: 0 };
  const index = (state?.queue || []).findIndex((i) => sameSinger(i.singer, singer));
  return index < 0 ? null : { item: state.queue[index], index, seconds: etaList(state, position)[index] };
}

/** "agora", "3 min", "1h05" */
export function minutesLabel(seconds) {
  const min = Math.round(seconds / 60);
  if (min < 1) return 'agora';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

// Começa por 'hidden', o padrão: o primeiro toque em F já mostra a fila (spec 019).
export const PANEL_MODES = ['hidden', 'pinned', 'auto'];
export const PANEL_LABELS = { auto: 'Quando mudar', pinned: 'Sempre', hidden: 'Nunca' };
export function nextPanelMode(mode) {
  const i = PANEL_MODES.indexOf(mode);
  return PANEL_MODES[(i + 1) % PANEL_MODES.length];
}
