// Etiqueta de áudio da TV (spec 019): de onde vem o som que está tocando. Puro.

/**
 * @param {{sound?: string, playingStems?: boolean, failed?: boolean}} s
 *   sound: o que pediram (spec 023); playingStems: o som vem das faixas separadas agora;
 *   failed: a separação ou a reprodução das faixas falhou
 * @returns {{kind: 'stems'|'original'|'fallback', text: string}}
 */
export function audioSource({ sound = 'original', playingStems, failed } = {}) {
  if (playingStems) return { kind: 'stems', text: sound === 'choir' ? 'Banda com coro' : 'Banda separada' };
  if (sound === 'original') return { kind: 'original', text: 'Áudio original' };
  return { kind: 'fallback', text: failed ? 'Áudio original: a banda falhou' : 'Áudio original: preparando a banda' };
}
