// Lógica pura da separação de voz e banda (spec 007): ordem das tarefas, cache e mix.
import { alignId } from './word-timing.js';
import { prepareOrder } from './away.js';

export const DEFAULT_MIX = Object.freeze({ vocals: 0, band: 1, original: 1 }); // original: som do vídeo (spec 014)
export const GUIDE_VOCALS = 0.25;
export const STEM_NAMES = ['vocals', 'instrumental'];
const VIDEO_ID = /^[\w-]{11}$/;

export const isVideoId = (id) => VIDEO_ID.test(String(id || ''));

/** Arredonda para 0,05 e limita a [0, 1]. */
function level(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(0, Math.min(1, n)) * 20) / 20;
}

export function normalizeMix(mix) {
  return {
    vocals: level(mix?.vocals, DEFAULT_MIX.vocals),
    band: level(mix?.band, DEFAULT_MIX.band),
    original: level(mix?.original, DEFAULT_MIX.original),
  };
}

/** Só os volumes que alguém mudou numa música. */
export function normalizeOwnMix(own) {
  const out = {};
  for (const k of Object.keys(DEFAULT_MIX)) if (own?.[k] != null && Number.isFinite(Number(own[k]))) out[k] = level(own[k], DEFAULT_MIX[k]);
  return out;
}

/** Volumes de uma música: o que alguém mudou nela e, no resto, o inicial do admin (spec 024). */
export const songMix = (initial, own) => ({ ...normalizeMix(initial), ...normalizeOwnMix(own) });

/** As músicas ajustadas mais recentes, no máximo `max`. */
export function keepRecent(songs, max = 500) {
  const list = Object.entries(songs);
  return list.length <= max ? songs : Object.fromEntries(list.sort((a, b) => b[1].at - a[1].at).slice(0, max));
}

/** Aplica { vocals?, band?, original? } (valores absolutos de 0 a 1) ou { guide: true } (alterna a voz guia). */
export function applyMixChange(mix, change = {}) {
  const cur = normalizeMix(mix);
  if (change.guide) return { ...cur, vocals: cur.vocals > 0 ? 0 : GUIDE_VOCALS };
  return normalizeMix({ vocals: change.vocals ?? cur.vocals, band: change.band ?? cur.band, original: change.original ?? cur.original });
}

/** Ids de vídeo que pediram voz e banda separadas, na ordem em que vão tocar (atual primeiro, de quem está ausente por último), sem repetição. */
export function wantedVideoIds(state) {
  const out = [];
  for (const it of prepareOrder(state)) {
    if (!it?.separate) continue;
    const id = it.video?.videoId;
    if (isVideoId(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Próximo vídeo a processar: o primeiro da ordem de tocar que ainda não tem status. */
export function pickNext(wanted, statuses) {
  return wanted.find((id) => !statuses[id]) ?? null;
}

/** Próximo vídeo já separado que ainda não teve o tom original procurado (spec 013). */
export function pickNextKey(wanted, statuses, keys) {
  return wanted.find((id) => statuses[id]?.status === 'ready' && keys[id] === undefined) ?? null;
}

/** Chave do tempo das palavras: a mesma música pode trocar de letra (spec 015). */
export const wordsKey = ({ videoId, lyrics }) => `${videoId}:${alignId(lyrics)}`;

/** Próxima música já separada que ainda não teve o tempo das palavras procurado (spec 015). */
export function pickNextWords(songs, statuses, tried) {
  return songs.find((s) => statuses[s.videoId]?.status === 'ready' && !tried.has(wordsKey(s))) ?? null;
}

/**
 * Escolhe pastas do cache para apagar até caber no limite.
 * @param {{id: string, bytes: number, usedAt: number}[]} entries
 * @param {number} maxBytes
 * @param {string[]} keep ids que não podem sair (fila e música atual)
 */
export function pruneList(entries, maxBytes, keep = []) {
  let total = entries.reduce((s, e) => s + e.bytes, 0);
  const out = [];
  const candidates = entries.filter((e) => !keep.includes(e.id)).sort((a, b) => a.usedAt - b.usedAt);
  for (const e of candidates) {
    if (total <= maxBytes) break;
    out.push(e.id);
    total -= e.bytes;
  }
  return out;
}

/**
 * Lê o progresso impresso por scripts/separar.py ("PROGRESSO 40"), pelo yt-dlp ("[download]  42.0%")
 * ou pela barra do tqdm durante a separação (" 45%|####5     | 29/64 [...").
 */
export function parseProgress(line) {
  const m = /^PROGRESSO (\d{1,3})\b/.exec(line) || /\[download\]\s+(\d{1,3}(?:\.\d+)?)%/.exec(line) || /^\s*(\d{1,3})%\|/.exec(line);
  return m ? Math.min(100, Math.round(Number(m[1]))) : null;
}

/**
 * Leitor do progresso de scripts/separar.py, que tem duas barras: a do download do modelo (só na primeira vez)
 * e a da separação. Cada uma ocupa um trecho, e o valor nunca volta: 100% só quando as faixas foram gravadas.
 * @returns {(line: string) => number | null}
 */
export function separationProgress() {
  let from = 5;  // antes de "PROGRESSO 20": carregando ou baixando o modelo
  let to = 20;
  let best = 0;
  return (line) => {
    const p = parseProgress(line);
    if (p == null) return null;
    let value = Math.round(from + ((to - from) * p) / 100);
    if (line.startsWith('PROGRESSO')) {
      value = p;
      if (p >= 20) { from = 20; to = 95; }
    }
    best = Math.max(best, value);
    return best;
  };
}

/** Status resumido para as telas: só os vídeos da fila e da música atual. */
export function publicStatuses(statuses, wanted) {
  const out = {};
  for (const id of wanted) if (statuses[id]) out[id] = { ...statuses[id] };
  return out;
}
