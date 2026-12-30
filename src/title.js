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

/** Partes do título separadas por traço, sem o que só diz que é karaokê: "Creep - Radiohead (Karaoke Version)" → ["Creep", "Radiohead"]. */
export function titleParts(title) {
  const text = shortTitle(title).replace(/\s*\|.*$/, '').replace(/\s*[([【][^()[\]【】]*(?:karaok|playback|cante junto)[^()[\]【】]*[)\]】]/gi, '');
  return text.split(/\s+[-–—]\s+/).map((s) => s.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trim())
    .filter((s) => s && !/^(vers[aã]o )?karaok[eê]$/i.test(s))
    .map((s) => s.replace(/^karaok[eê]\s+|\s+karaok[eê]$/gi, ''));
}

/**
 * Música e artista, para mostrar separados. O YouTube só dá o título do vídeo: "Artista - Música" é o comum,
 * e o acervo de letras (`item.artist`, spec 019), a letra encontrada ou o canal dizem quando está ao contrário.
 * @returns {{track: string, artist: string, sure: boolean}} artist vazio quando não dá para saber; sure: a ordem foi confirmada
 */
export function songParts(item) {
  const channel = String(item?.video?.channel || '').replace(/\s*-\s*topic$/i, '').replace(/VEVO$/, '').trim();
  const known = [item?.artist, item?.lyrics?.artist, channel].filter(Boolean);
  const isKnown = (part) => known.some((k) => same(part, k));
  const parts = titleParts(item?.video?.title);
  if (parts.length < 2) return { track: parts[0] || shortTitle(item?.video?.title), artist: item?.lyrics?.artist || (NOT_ARTIST.test(channel) ? '' : channel), sure: false };
  const at = isKnown(parts[0]) ? 0 : parts.findIndex(isKnown);
  if (at > 0) return { track: parts.slice(0, at).join(' - '), artist: parts[at], sure: true };
  return { track: parts.slice(1).join(' - '), artist: parts[0], sure: at === 0 };
}

/** "Música · Artista", para listas. */
export function songLabel(item) {
  const { track, artist } = songParts(item);
  return [track, artist].filter(Boolean).join(' · ');
}
