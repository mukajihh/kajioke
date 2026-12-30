// Busca no catálogo do YouTube sem precisar de chave de API (via youtubei.js).
import { Innertube } from 'youtubei.js';
import { cleanTracks } from './captions.js';

let clientPromise = null;
function client() {
  if (!clientPromise) {
    clientPromise = Innertube.create({ retrieve_player: false, lang: 'pt', location: 'BR' })
      .catch((err) => { clientPromise = null; throw err; });
  }
  return clientPromise;
}

/** Converte o formato novo do YouTube (LockupView) para o mesmo formato de um nó Video. */
export function fromLockup(l) {
  const parts = l.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts || [];
  return {
    video_id: l.content_id,
    title: l.metadata?.title,
    author: { name: parts[0]?.text?.toString?.() || '' },
    duration: l.duration,
    is_live: false,
  };
}

/** Nós de busca que são vídeos comuns: Video (formato clássico) ou LockupView de vídeo. */
export function videoNodes(list) {
  return (list || []).flatMap((v) => {
    if (v?.type === 'Video') return [v];
    if (v?.type === 'LockupView' && v.content_type === 'VIDEO' && v.content_id) return [fromLockup(v)];
    return [];
  });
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
    officialArtist: Boolean(v.author?.is_verified_artist),
  };
}

const KARAOKE_RE = /karaok|playback|instrumental|sing ?king|kara ?fun|singer!|backing track|sem voz|no vocals?/i;
const OFFICIAL_TITLE_RE = /official (music )?(video|audio|clip)|clipe oficial|v[ií]deo ?clipe|videoclipe|(v[ií]deo|[aá]udio) oficial|\(official\)|\(oficial\)/i;
const OFFICIAL_CHANNEL_RE = /\s-\s(topic|tópico)$|vevo$/i;

/** Classifica um resultado: 'karaoke', 'oficial' ou 'outro'. Karaokê tem precedência. */
export function classifyVideo(r) {
  const title = String(r.title || ''); const channel = String(r.channel || '');
  if (KARAOKE_RE.test(title) || KARAOKE_RE.test(channel)) return 'karaoke';
  if (r.officialArtist || OFFICIAL_CHANNEL_RE.test(channel) || OFFICIAL_TITLE_RE.test(title)) return 'oficial';
  return 'outro';
}

const KIND_ORDER = { oficial: 0, outro: 1, karaoke: 2 };

/**
 * Junta listas de resultados (em ordem de relevância), remove repetidos e ordena:
 * oficiais, depois outros, depois karaokê. Dentro do grupo mantém a ordem do YouTube.
 */
export function rankResults(lists, limit = 30) {
  const seen = new Set(); const all = [];
  for (const list of lists) {
    for (const r of list || []) {
      if (!r || seen.has(r.videoId)) continue;
      seen.add(r.videoId);
      all.push({ ...r, kind: classifyVideo(r) });
    }
  }
  return all
    .map((r, i) => ({ r, i }))
    .sort((a, b) => KIND_ORDER[a.r.kind] - KIND_ORDER[b.r.kind] || a.i - b.i)
    .map(({ r }) => r)
    .slice(0, limit);
}

async function rawSearch(text, retry = true) {
  const yt = await client();
  const res = await yt.search(text, { type: 'video' });
  const videos = videoNodes(res.videos);
  if (!videos.length && retry) {
    // Às vezes a sessão do YouTube passa a devolver um formato que o parser não entende
    // (lista vazia). Uma sessão nova resolve: descarta o cliente e tenta de novo.
    const types = [...new Set((res.results || []).map((v) => v.type))].join(', ') || 'nenhum';
    console.warn(`Busca "${text}" veio vazia (tipos: ${types}); recriando a sessão do YouTube.`);
    clientPromise = null;
    return rawSearch(text, false);
  }
  return videos
    .map(toResult)
    .filter((r) => r && !r.isLive && r.duration > 0 && r.duration < 20 * 60);
}

/**
 * @param {string} query
 * @param {{karaoke?: boolean}} opts  karaoke=true: só versões karaokê (comportamento antigo).
 *   Padrão: clipes oficiais primeiro, depois outros vídeos e, por último, versões karaokê.
 */
export async function searchVideos(query, { karaoke = false } = {}) {
  const q = query.trim();
  if (!q) return [];
  if (karaoke) {
    const full = /karaok/i.test(q) ? q : `${q} karaoke`;
    return rankResults([await rawSearch(full)], 20);
  }
  const queries = /karaok/i.test(q) ? [q] : [q, `${q} karaoke`];
  const settled = await Promise.allSettled(queries.map((t) => rawSearch(t)));
  const ok = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value);
  if (!ok.length) throw settled[0].reason;
  return rankResults(ok, 30);
}

/** Legendas e duração a partir da resposta do youtubei.js (spec 018). */
export function toDetails(info) {
  return {
    duration: Number(info?.basic_info?.duration) || 0,
    captions: cleanTracks((info?.captions?.caption_tracks || []).map((t) => ({
      lang: t.language_code, name: t.name?.toString?.() || '', auto: t.kind === 'asr',
    }))),
  };
}

/** Consulta quais legendas o vídeo tem e quanto ele dura. */
export async function videoDetails(videoId) {
  const yt = await client();
  // Só o cliente ANDROID lista as legendas sem baixar o player; os da web respondem "atualize a página".
  const info = await yt.getBasicInfo(videoId, { client: 'ANDROID' });
  const details = toDetails(info);
  // Resposta recusada também vem sem legendas: não dá para concluir que o vídeo não tem.
  if (info?.playability_status?.status !== 'OK') throw new Error(info?.playability_status?.reason || 'o YouTube não informou os dados do vídeo');
  return details;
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
