// Busca no catálogo do YouTube sem precisar de chave de API (via youtubei.js).
import { Innertube } from 'youtubei.js';

let clientPromise = null;
function client() {
  if (!clientPromise) {
    clientPromise = Innertube.create({ retrieve_player: false, lang: 'pt', location: 'BR' })
      .catch((err) => { clientPromise = null; throw err; });
  }
  return clientPromise;
}

export function toResult(v) {
  const id = v.video_id || v.id;
  if (!id) return null;
  const duration = v.duration?.seconds || 0;
  return {
    videoId: id,
    title: v.title?.toString?.() || v.title?.text || '',
    channel: v.author?.name || '',
    duration,
    durationText: v.duration?.text || v.length_text?.toString?.() || '',
    thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    isLive: Boolean(v.is_live),
  };
}

/**
 * @param {string} query
 * @param {{karaoke?: boolean}} opts  karaoke=true acrescenta "karaoke" à busca
 */
export async function searchVideos(query, { karaoke = true } = {}) {
  const q = query.trim();
  if (!q) return [];
  const full = karaoke && !/karaok/i.test(q) ? `${q} karaoke` : q;
  const yt = await client();
  const res = await yt.search(full, { type: 'video' });
  return (res.videos || [])
    .filter((v) => v.type === 'Video')
    .map(toResult)
    .filter((r) => r && !r.isLive && r.duration > 0 && r.duration < 20 * 60)
    .slice(0, 20);
}

/** Extrai o ID de um link do YouTube (watch, youtu.be, shorts, embed, music) ou de um ID puro. */
export function parseVideoId(input) {
  const s = String(input || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let url;
  try { url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v');
    if (!id) {
      const m = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);
      if (m) id = m[1];
    }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** Monta um Video a partir de um link colado, usando o oEmbed público do YouTube. */
export async function resolveVideo(input, fetchImpl = fetch) {
  const videoId = parseVideoId(input);
  if (!videoId) return null;
  let title = 'Vídeo do YouTube';
  let channel = '';
  try {
    const res = await fetchImpl(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`);
    if (res.ok) {
      const data = await res.json();
      title = data.title || title;
      channel = data.author_name || '';
    }
  } catch { /* sem título, mas ainda dá para tocar */ }
  return {
    videoId, title, channel, duration: 0, durationText: '',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  };
}
