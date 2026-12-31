// Tempo estimado até cada item da fila começar. Puro: roda no Node (testes) e no navegador (TV).
import { activeQueue, isAway, sameSinger } from './away.js';

export const DEFAULT_DURATION = 240; // link colado sem duração conhecida
export const TRANSITION = 5;         // tela "Próxima música" entre vídeos; o admin pode mudar (spec 024)

const gap = (state) => state?.settings?.countdown ?? TRANSITION;
const dur = (item) => (item?.video?.duration > 0 ? item.video.duration : DEFAULT_DURATION);

/**
 * @param {{queue: object[], player: {current: object|null}, away?: object[]}} state
 * @param {number} position posição atual (s) da música tocando
 * @returns {(number|null)[]} segundos até cada item de `state.queue` começar; null = pessoa ausente (spec 022)
 */
export function etaList(state, position = 0) {
  const cur = state?.player?.current;
  let t = cur ? Math.max(0, dur(cur) - (Number(position) || 0)) + gap(state) : 0;
  return (state?.queue || []).map((item) => {
    if (isAway(state, item.singer)) return null;
    const start = t;
    t += dur(item) + gap(state);
    return start;
  });
}

/** Segundos até começar uma música que entrasse agora neste lugar da fila; sem lugar, no fim (spec 012). */
export function queueEnd(state, position = 0, at = Infinity) {
  const queue = (state?.queue || []).slice(0, at);
  return etaList({ ...state, queue: [...queue, {}] }, position).at(-1);
}

/**
 * Próxima vez de uma pessoa (spec 012).
 * @returns {{item: object, index: number, seconds: number|null, away?: boolean}|null}
 *   index: quantas músicas tocam antes; 0 = é a próxima; -1 = está cantando agora. Quem está ausente não tem tempo (spec 022).
 */
export function nextTurn(state, singer, position = 0) {
  const current = state?.player?.current;
  if (current && sameSinger(current.singer, singer)) return { item: current, index: -1, seconds: 0 };
  const queue = state?.queue || [];
  const at = queue.findIndex((i) => sameSinger(i.singer, singer));
  if (at < 0) return null;
  const index = activeQueue({ ...state, queue: queue.slice(0, at) }).length;
  return { item: queue[at], index, seconds: etaList(state, position)[at], ...(isAway(state, singer) && { away: true }) };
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
