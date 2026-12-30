// Aparência da letra na TV (spec 005, 015 e 021). Puro: roda no Node e no navegador.
export const DEFAULT_STYLE = Object.freeze({ size: 1, shadow: false, position: 'bottom', byWord: true, romaji: true });
export const SIZE_MIN = 0.6;
export const SIZE_MAX = 1.8;

const clampSize = (v) => Math.round(Math.min(SIZE_MAX, Math.max(SIZE_MIN, v)) * 10) / 10;

/** Normaliza um estilo vindo do disco ou de versões antigas. */
export function normalizeStyle(s) {
  const size = Number(s?.size);
  return {
    size: Number.isFinite(size) ? clampSize(size) : DEFAULT_STYLE.size,
    shadow: typeof s?.shadow === 'boolean' ? s.shadow : DEFAULT_STYLE.shadow,
    position: s?.position === 'center' ? 'center' : 'bottom',
    byWord: typeof s?.byWord === 'boolean' ? s.byWord : DEFAULT_STYLE.byWord,
    romaji: typeof s?.romaji === 'boolean' ? s.romaji : DEFAULT_STYLE.romaji,
  };
}

/**
 * Aplica uma mudança pedida pela TV ou pelo celular.
 * @param {object} style estilo atual
 * @param {{size?: number, shadow?: 'toggle'|boolean, position?: 'bottom'|'center'|'toggle', byWord?: 'toggle'|boolean, romaji?: 'toggle'|boolean}} change
 *   `size` é um delta (ex.: +0.1 / -0.1); `byWord` pinta palavra por palavra ou a linha inteira; `romaji` mostra letra japonesa em alfabeto ocidental
 */
export function applyStyleChange(style, change = {}) {
  const s = normalizeStyle(style);
  if (change.size !== undefined && Number.isFinite(Number(change.size))) {
    const delta = Math.max(-0.5, Math.min(0.5, Number(change.size)));
    s.size = clampSize(s.size + delta);
  }
  if (change.shadow === 'toggle') s.shadow = !s.shadow;
  else if (typeof change.shadow === 'boolean') s.shadow = change.shadow;
  if (change.position === 'toggle') s.position = s.position === 'center' ? 'bottom' : 'center';
  else if (change.position === 'center' || change.position === 'bottom') s.position = change.position;
  if (change.byWord === 'toggle') s.byWord = !s.byWord;
  else if (typeof change.byWord === 'boolean') s.byWord = change.byWord;
  if (change.romaji === 'toggle') s.romaji = !s.romaji;
  else if (typeof change.romaji === 'boolean') s.romaji = change.romaji;
  return s;
}
