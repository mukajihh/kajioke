// Título curto, só para mostrar na tela (spec 012). Puro: roda no Node (testes) e no navegador.
const NOISE = /\b(oficial|official|videoclipe?|video|clipe?|lyrics?|letra|legendado|audio|hd|hq|4k|visuali[sz]er)\b/i;
const unaccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

/** Tira do título os parênteses de divulgação: "Infiel (Clipe Oficial) [HD]" → "Infiel". "(Ao Vivo)" fica. */
export function shortTitle(title) {
  const full = String(title ?? '').trim();
  const short = full.replace(/\s*[([]([^()[\]]*)[)\]]/g, (all, inside) => (NOISE.test(unaccent(inside)) ? '' : all)).replace(/\s+/g, ' ').trim();
  return short || full;
}
