// Letras sincronizadas via LRCLIB (https://lrclib.net), gratuito e sem chave.
import { fileLines, sameLyrics } from './word-timing.js';
import { parseSong, lyricsQueries, normalize, isRemix, sameArtist, sameTrack, versionOf } from './song-info.js';

const LRCLIB = 'https://lrclib.net/api';
const UA = 'kajioke (https://github.com/mukajihh/kajioke)';

/** Diferença máxima, em segundos, entre a duração do vídeo e a da letra (spec 018). */
export const DURATION_TOLERANCE = 1;

/** Converte LRC em [{ t: segundos, text }]. */
export function parseLrc(lrc) {
  if (!lrc) return [];
  const lines = [];
  for (const raw of String(lrc).split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    if (!tags.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) {
      const t = Number(m[1]) * 60 + Number(m[2].replace(':', '.'));
      lines.push({ t: Math.round(t * 1000) / 1000, text });
    }
  }
  return lines.sort((a, b) => a.t - b.t);
}

async function getJson(url, fetchImpl) {
  let res = await fetchImpl(url, { headers: { 'User-Agent': UA } });
  if (res.status === 429 || res.status === 503) { // sobrecarregado: espera o que ele pedir (até 5 s) e tenta mais uma vez
    const wait = Number(res.headers?.get('retry-after') ?? 1);
    await new Promise((r) => setTimeout(r, Math.min(5, wait >= 0 ? wait : 1) * 1000));
    res = await fetchImpl(url, { headers: { 'User-Agent': UA } });
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
  return res.json();
}

/**
 * Procura a letra de um vídeo, da busca mais específica para a mais genérica (spec 018).
 * Só vale letra da mesma música com a duração do vídeo; sem duração, nada pode ser conferido.
 * @returns {Promise<null | {id, artist, track, synced: {t, text, words?}[], timing?: string, plain: string}>}
 */
export async function findLyrics({ title, channel, duration }, fetchImpl = fetch) {
  if (!(duration > 0)) return null;
  const song = { ...parseSong({ title, channel }), remix: isRemix(title) };
  const seen = new Map();
  let failure = null;
  let best = null;
  for (const { q, track, artist } of lyricsQueries(song)) {
    const params = q ? `q=${encodeURIComponent(q)}` : `track_name=${encodeURIComponent(track)}&artist_name=${encodeURIComponent(artist)}`;
    try {
      for (const c of await getJson(`${LRCLIB}/search?${params}`, fetchImpl) || []) seen.set(c.id, c);
    } catch (err) { failure = err; continue; }
    best = pickBest([...seen.values()], song, duration);
    if (best?.syncedLyrics) break; // sem tempo, ainda vale procurar uma sincronizada
  }
  best ||= pickUnsure([...seen.values()], song, duration);
  if (best) return toLyrics(await withFile(best, fetchImpl));
  if (failure) throw failure; // não dá para dizer que a letra não existe
  return null;
}

/** A busca pode vir sem o arquivo com o tempo por palavra: pede a letra inteira. Se falhar, segue só com as linhas. */
async function withFile(c, fetchImpl) {
  if (!c.hasWordSync || c.lyricsfile) return c;
  try { return await getJson(`${LRCLIB}/get/${encodeURIComponent(c.id)}`, fetchImpl) || c; } catch { return c; }
}

/** Lista candidatos para o usuário escolher manualmente. */
export async function searchLyrics(q, fetchImpl = fetch) {
  const list = await getJson(`${LRCLIB}/search?q=${encodeURIComponent(q)}`, fetchImpl);
  return (list || []).filter((c) => !c.instrumental).slice(0, 15).map((c) => ({
    id: c.id, artist: c.artistName, track: c.trackName, album: c.albumName,
    duration: c.duration, synced: Boolean(c.syncedLyrics), words: Boolean(c.syncedLyrics && c.hasWordSync),
  }));
}

export async function getLyricsById(id, fetchImpl = fetch) {
  const c = await getJson(`${LRCLIB}/get/${encodeURIComponent(id)}`, fetchImpl);
  return c ? toLyrics(c) : null;
}

const fits = (c, song, duration) => !c.instrumental && isRemix(c.trackName) === Boolean(song.remix) && Boolean(c.syncedLyrics || c.plainLyrics)
  && c.duration > 0 && Math.abs(Math.round(c.duration) - duration) <= DURATION_TOLERANCE;

/** Melhor primeiro: com tempo, mesma gravação, mesma versão, duração mais próxima e tempo por palavra (spec 015). */
function rank(list, { version }, duration) {
  const key = (c) => {
    const v = versionOf(c.trackName, c.albumName);
    const sameKind = v.kind === version.kind;
    const place = normalize(version.detail);
    return [
      c.syncedLyrics ? 0 : 1,
      place && sameKind && ` ${normalize(`${c.trackName} ${c.albumName}`)} `.includes(` ${place} `) ? 0 : 1,
      sameKind ? 0 : 1,
      Math.round(Math.abs(c.duration - duration)),
      c.syncedLyrics && c.hasWordSync ? 0 : 1,
    ];
  };
  return list.map((c) => ({ c, k: key(c) }))
    .sort((a, b) => a.k.reduce((d, v, i) => d || v - b.k[i], 0)).map(({ c }) => c);
}

/** Melhor letra da mesma música, do mesmo artista e com a duração do vídeo; null se nenhuma servir. */
export function pickBest(list, song, duration) {
  const { artist, track, artistFrom } = song;
  if (!artist) return null;
  const isSong = (c) => (sameTrack(c.trackName, track) && sameArtist(c.artistName, artist))
    // Muitos vídeos usam "Música - Artista".
    || (artistFrom === 'title' && sameTrack(c.trackName, artist) && sameArtist(c.artistName, track));
  return rank(list.filter((c) => fits(c, song, duration) && isSong(c)), song, duration)[0] || null;
}

/**
 * O título não diz o artista (ele pode ser só o nome de um canal de fã): aceita a letra
 * se todas as que têm o mesmo nome e a mesma duração forem do mesmo artista ou iguais (regravações).
 */
export function pickUnsure(list, song, duration) {
  if (song.artistFrom === 'title') return null;
  const [best, ...others] = rank(list.filter((c) => fits(c, song, duration) && sameTrack(c.trackName, song.track)), song, duration);
  if (!best) return null;
  const agrees = (c) => sameArtist(c.artistName, best.artistName) || sameLyrics(toLyrics(best), toLyrics(c));
  return others.every(agrees) ? best : null;
}

function toLyrics(c) {
  const lines = parseLrc(c.syncedLyrics);
  const withWords = fileLines(lines, c.lyricsfile);
  return {
    id: c.id,
    artist: c.artistName,
    track: c.trackName,
    duration: c.duration,
    synced: withWords || lines,
    ...(withWords && { timing: 'words' }),
    plain: c.plainLyrics || '',
  };
}
