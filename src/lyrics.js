// Letras sincronizadas via LRCLIB (https://lrclib.net), gratuito e sem chave.
import { addFileWords } from './word-timing.js';

const LRCLIB = 'https://lrclib.net/api';
const UA = 'karaoke-central (https://github.com/mukajihh/karaoke-central)';

const NOISE = [
  'karaok[eê]', 'vers[aã]o karaok[eê]', 'playback', 'instrumental', 'lyrics?', 'letra',
  'com letra', 'legendado', 'official( music)?( video| audio)?', 'oficial', 'clipe( oficial)?',
  'video( oficial| clipe)?', 'audio', 'hd', '4k', 'ao vivo', 'live', 'cover', 'sing ?king',
  'cantar', 'm[uú]sica', 'original', 'remastered', 'remaster', 'tom( original)?',
];
const NOISE_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${NOISE.join('|')})(?![\\p{L}\\p{N}])`, 'giu');

/** Limpa um título de vídeo do YouTube e tenta separar artista e música. */
export function parseVideoTitle(title, channel = '') {
  let t = String(title || '')
    .replace(/[\[(【][^\])】]*[\])】]/g, ' ') // remove (…) e […]
    .replace(/\|.*$/, ' ')                   // remove tudo depois de |
    .replace(/#\S+/g, ' ')
    .replace(/\b(ft\.?|feat\.?)\s.*$/i, ' ')
    .replace(NOISE_RE, ' ')
    .replace(/[“”"]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  let artist = '';
  let track = t;
  const parts = t.split(/\s+[-–—]\s+|\s*[-–—]\s+|\s+[-–—]\s*/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    artist = parts[0];
    track = parts.slice(1).join(' ');
  } else if (channel && !/karaok|kara ?fun|sing|cante|playback/i.test(channel)) {
    artist = channel.replace(/\s*-\s*topic$/i, '').replace(/VEVO$/i, '').trim();
  }
  track = track.replace(/[-–—:]+\s*$/, '').trim();
  artist = artist.replace(/[-–—:]+\s*$/, '').trim();
  return { artist, track, query: [artist, track].filter(Boolean).join(' ').trim() || t };
}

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

function normalize(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Pontua um resultado do LRCLIB (maior é melhor). */
export function scoreCandidate(c, { artist, track, duration }) {
  if (c.instrumental) return -100;
  let s = 0;
  if (c.syncedLyrics) s += 50;
  else if (c.plainLyrics) s += 10;
  const ct = normalize(c.trackName); const nt = normalize(track);
  const ca = normalize(c.artistName); const na = normalize(artist);
  if (nt && ct === nt) s += 30; else if (nt && (ct.includes(nt) || nt.includes(ct))) s += 15;
  if (na && ca === na) s += 20; else if (na && (ca.includes(na) || na.includes(ca))) s += 10;
  if (duration && c.duration) {
    const diff = Math.abs(c.duration - duration);
    // vídeos de karaokê costumam ter intro/outro diferentes; tolerância maior.
    // Acima de 30 s quase sempre é outra gravação (cover, versão editada etc.):
    // a penalidade forte garante que nunca vença um candidato de duração próxima.
    let d = diff <= 3 ? 15 : diff <= 10 ? 8 : diff <= 25 ? 2 : diff <= 30 ? -10 : -60;
    // sem artista no título, a duração é a melhor pista de qual gravação é
    if (!na && d > 0) d *= 2;
    s += d;
  }
  return s;
}

async function getJson(url, fetchImpl) {
  const res = await fetchImpl(url, { headers: { 'User-Agent': UA } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`LRCLIB ${res.status}`);
  return res.json();
}

/**
 * Procura a melhor letra para um vídeo.
 * @returns {Promise<null | {id, artist, track, synced: {t, text, words?}[], timing?: string, plain: string}>}
 */
export async function findLyrics({ title, channel, duration, query }, fetchImpl = fetch) {
  const parsed = parseVideoTitle(title, channel);
  const info = { ...parsed, duration };
  const searches = [];
  if (query) searches.push(`${LRCLIB}/search?q=${encodeURIComponent(query)}`);
  if (parsed.artist && parsed.track) {
    searches.push(`${LRCLIB}/search?track_name=${encodeURIComponent(parsed.track)}&artist_name=${encodeURIComponent(parsed.artist)}`);
  }
  searches.push(`${LRCLIB}/search?q=${encodeURIComponent(parsed.query)}`);

  const seen = new Map();
  for (const url of searches) {
    const list = await getJson(url, fetchImpl);
    for (const c of list || []) seen.set(c.id, c);
    const best = pickBest([...seen.values()], info);
    if (best && best.syncedLyrics && matchScore(best, info) >= 80) break;
  }
  const best = pickBest([...seen.values()], info);
  if (!best || (!best.syncedLyrics && !best.plainLyrics)) return null;
  return toLyrics(await withFile(best, fetchImpl));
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

/** O nome da música do candidato precisa bater com o procurado (descarta outras músicas). */
function titleMatches(c, track) {
  const nt = normalize(track); const ct = normalize(c.trackName);
  if (!nt) return true;
  return Boolean(ct) && (ct.includes(nt) || nt.includes(ct));
}

/**
 * Pontuação final de um candidato: só vale se o nome da música bater. Muitos vídeos
 * usam "Música - Artista", então também testamos artista e música trocados.
 */
function matchScore(c, info) {
  const options = [info];
  if (info.artist && info.track) options.push({ ...info, artist: info.track, track: info.artist });
  let best = -Infinity;
  for (const o of options) {
    if (titleMatches(c, o.track)) best = Math.max(best, scoreCandidate(c, o));
  }
  return best;
}

export function pickBest(list, info) {
  let best = null; let bestScore = -Infinity;
  for (const c of list) {
    // Tempo por palavra só desempata (spec 015).
    const s = matchScore(c, info);
    const words = Boolean(c.syncedLyrics && c.hasWordSync);
    if (s > bestScore || (s === bestScore && words && !best.hasWordSync)) { best = c; bestScore = s; }
  }
  return bestScore > 20 ? best : null;
}

function toLyrics(c) {
  const lines = parseLrc(c.syncedLyrics);
  const withWords = addFileWords(lines, c.lyricsfile);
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
