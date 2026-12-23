// Lógica pura do ponto da música (spec 011), em segundos.

export const END_MARGIN = 1; // avançar além do fim para aqui, e o vídeo termina sozinho
const MAX_GUESS = 2;         // s: sem aviso da TV por mais que isso, não estima além

/**
 * Tempo atual estimado: último aviso da TV mais o que passou desde então.
 * @param {{position: number, at: number, moving: boolean}} last at em ms
 */
export function livePosition({ position = 0, at = 0, moving = false } = {}, now = Date.now()) {
  if (!moving) return position;
  return position + Math.max(0, Math.min(MAX_GUESS, (now - at) / 1000));
}

/**
 * Ponto de destino para { to } (absoluto) ou { delta } (soma ao atual), dentro da música.
 * Devolve null se o pedido for inválido.
 */
export function seekTarget(current, duration, { to, delta } = {}) {
  const target = typeof to === 'number' ? to : typeof delta === 'number' ? current + delta : NaN;
  if (!Number.isFinite(target)) return null;
  return Math.max(0, Math.min(Math.max(0, duration - END_MARGIN), target));
}
