// Título curto, só para mostrar na tela (spec 012). Puro: roda no Node (testes) e no navegador.
const NOISE = /\b(oficial|official|videoclipe?|video|clipe?|lyrics?|letra|legendado|audio|hd|hq|4k|visuali[sz]er)\b/i;
const unaccent = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

/** Texto para comparar: sem acento, maiúscula e espaço sobrando. */
export const plain = (s) => unaccent(String(s ?? '')).replace(/\s+/g, ' ').trim().toLowerCase();

/** Tira do título os parênteses de divulgação: "Infiel (Clipe Oficial) [HD]" → "Infiel". "(Ao Vivo)" fica. */
export function shortTitle(title) {
  const full = String(title ?? '').trim();
  const short = full.replace(/\s*[([]([^()[\]]*)[)\]]/g, (all, inside) => (NOISE.test(unaccent(inside)) ? '' : all)).replace(/\s+/g, ' ').trim();
  return short || full;
}

const NOT_ARTIST = /karaok|kara ?fun|sing|cante|playback|canta/i;
const same = (a, b) => Boolean(plain(a) && plain(b)) && (plain(a).includes(plain(b)) || plain(b).includes(plain(a)));

/**
 * Música e artista, para mostrar separados. O YouTube só dá o título do vídeo: "Artista - Música" é o comum,
 * e a letra encontrada ou o canal dizem quando está ao contrário.
 * @returns {{track: string, artist: string}} artist vazio quando não dá para saber
 */
export function songParts(item) {
  const channel = String(item?.video?.channel || '').replace(/\s*-\s*topic$/i, '').replace(/VEVO$/, '').trim();
  const known = [item?.lyrics?.artist, channel].filter(Boolean);
  const full = shortTitle(item?.video?.title);
  const parts = full.replace(/\s*\|.*$/, '').split(/\s+[-–—]\s+/).map((s) => s.trim()).filter((s) => s && !/^(vers[aã]o )?karaok[eê]$/i.test(s));
  if (parts.length < 2) return { track: parts[0] || full, artist: item?.lyrics?.artist || (NOT_ARTIST.test(channel) ? '' : channel) };
  const last = parts.at(-1);
  const reversed = known.some((k) => same(last, k)) && !known.some((k) => same(parts[0], k));
  return reversed ? { track: parts.slice(0, -1).join(' - '), artist: last } : { track: parts.slice(1).join(' - '), artist: parts[0] };
}
