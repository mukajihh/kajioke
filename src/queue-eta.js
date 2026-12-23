// Tempo estimado até cada item da fila começar. Puro: roda no Node (testes) e no navegador (TV).
export const DEFAULT_DURATION = 240; // link colado sem duração conhecida
export const TRANSITION = 3;         // tela "Próxima música" entre vídeos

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

/** "agora", "em ~1 min", "em ~12 min", "em ~1h05" */
export function formatEta(seconds) {
  const min = Math.round(seconds / 60);
  if (min < 1) return 'agora';
  if (min < 60) return `em ~${min} min`;
  return `em ~${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

export const PANEL_MODES = ['auto', 'pinned', 'hidden'];
export const PANEL_LABELS = { auto: 'Automático', pinned: 'Sempre', hidden: 'Oculto' };
export function nextPanelMode(mode) {
  const i = PANEL_MODES.indexOf(mode);
  return PANEL_MODES[(i + 1) % PANEL_MODES.length];
}
