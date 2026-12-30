// Qual parte do título é o artista? "Artista - Música" e "Música - Artista" são comuns nos karaokês (spec 019).
import { plain, songParts, titleParts } from './title.js';

const API = 'https://lrclib.net/api/search';
const UA = 'kajioke (https://github.com/mukajihh/kajioke)';
const LINKING = new Set(['e', 'and', 'y', 'x', 'the', 'feat', 'ft', 'part']);

const words = (s) => {
  const all = plain(s).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const main = all.filter((w) => !LINKING.has(w));
  return main.length ? main : all;
};
const sameTrack = (a, b) => words(a).join(' ') === words(b).join(' ');
/** "Queen" = "Queen & David Bowie" */
const sameArtist = (a, b) => {
  const [few, many] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return few.length > 0 && few.every((w) => many.includes(w));
};

/** Conta em que ordem as gravações do acervo combinam com as duas partes. null: não dá para saber. */
export function artistByVotes([first, second], songs) {
  const count = (artist, track) => songs.filter((s) => sameArtist(s.artistName, artist) && sameTrack(s.trackName, track)).length;
  const straight = count(first, second);
  const reversed = count(second, first);
  return straight === reversed ? null : straight > reversed ? first : second;
}

/** Artista do vídeo, ou null se o título não deixa dúvida, se ninguém conhece a música ou se a internet falhar. */
export async function findArtist(video, fetchImpl = fetch) {
  const parts = titleParts(video?.title);
  if (parts.length < 2 || songParts({ video }).sure) return null;
  const q = [...words(parts[0]), ...words(parts[1])].join(' ');
  try {
    const res = await fetchImpl(`${API}?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    return res.ok ? artistByVotes(parts, (await res.json()) || []) : null;
  } catch { return null; }
}
