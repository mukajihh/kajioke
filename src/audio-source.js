// Etiqueta de áudio da TV (spec 019): de onde vem o som que está tocando. Puro.

/**
 * @param {{separate?: boolean, playingStems?: boolean, failed?: boolean}} s
 *   separate: pediram voz e banda; playingStems: o som vem das faixas separadas agora;
 *   failed: a separação ou a reprodução das faixas falhou
 * @returns {{kind: 'stems'|'original'|'fallback', text: string}}
 */
export function audioSource({ separate, playingStems, failed } = {}) {
  if (playingStems) return { kind: 'stems', text: 'Banda separada' };
  if (!separate) return { kind: 'original', text: 'Áudio original' };
  return { kind: 'fallback', text: failed ? 'Áudio original: a banda falhou' : 'Áudio original: preparando a banda' };
}
