// Sons que se pode pedir e modelos que separam cada um (spec 023). Puro.

export const SOUNDS = ['band', 'choir', 'original'];
const VIDEO_ID = /^[\w-]{11}$/;
const CHOIR = '~coro'; // o vídeo só com a banda continua na pasta de sempre, para aproveitar o que já foi separado

/** Som pedido num item ou num pedido do celular. Antes da spec 023 existia só `separate`: sim ou não. */
export function soundOf(from) {
  if (SOUNDS.includes(from?.sound)) return from.sound;
  return from?.separate ? 'band' : 'original';
}

/** Item no formato atual, sem o campo antigo. */
export function withSound({ separate, ...item }) {
  return { ...item, sound: soundOf({ separate, sound: item.sound }) };
}

/** Pasta e chave das faixas de um vídeo com este som; null = música original. public/shared.js tem a mesma regra. */
export function stemKey(videoId, sound) {
  if (!VIDEO_ID.test(String(videoId || '')) || sound === 'original' || !SOUNDS.includes(sound)) return null;
  return sound === 'choir' ? `${videoId}${CHOIR}` : videoId;
}

/** @returns {{videoId: string, sound: string}|null} */
export function parseStemKey(key) {
  const s = String(key ?? '');
  const sound = s.endsWith(CHOIR) ? 'choir' : 'band';
  const videoId = sound === 'choir' ? s.slice(0, -CHOIR.length) : s;
  return VIDEO_ID.test(videoId) ? { videoId, sound } : null;
}

const FAST = { id: 'fast', name: 'Rápido', file: 'UVR-MDX-NET-Voc_FT.onnx', mb: 67 };
const DETAILED_APPLE = { id: 'detailed', name: 'Detalhado', file: 'vocals_mel_band_roformer.ckpt', mb: 913 };
const DETAILED = { id: 'detailed', name: 'Detalhado', file: 'model_bs_roformer_ep_317_sdr_12.9755.ckpt', mb: 639 };
export const CHOIR_MODEL = { id: 'choir', name: 'Com coro', file: 'mel_band_roformer_karaoke_gabox.ckpt', mb: 913 };

/** Modelos de "só a banda" neste computador, o padrão primeiro. Fora do Mac, o padrão espera o teste no Windows (T008). */
export function bandModels(device) {
  return device === 'mps' ? [FAST, DETAILED_APPLE] : [DETAILED, FAST];
}

/**
 * Modelos a tentar, em ordem. O último recurso é outro que já está no computador: não baixa nada à toa.
 * @param {string} sound 'band' ou 'choir'
 * @param {{device: string, chosen?: string|null, has: (file: string) => boolean}} o chosen: modelo escolhido (id)
 * @returns {{use: object[], download: object|null}} download: baixar por trás, porque outro já serve por enquanto
 */
export function planModels(sound, { device, chosen, has }) {
  if (sound === 'choir') return { use: [CHOIR_MODEL], download: null };
  const all = bandModels(device);
  const first = all.find((m) => m.id === chosen) || all[0];
  const order = [first, ...all.filter((m) => m !== first)];
  const here = order.filter((m) => has(m.file));
  if (!here.length || here.includes(first)) return { use: [...new Set([first, ...(first === all[0] ? [] : [all[0]]), ...here])], download: null };
  return { use: here, download: first };
}

/** Com coro só começa ligado com placa de vídeo compatível: sem ela, pode demorar vários minutos. */
export const choirByDefault = (device) => device === 'mps' || device === 'cuda';

const LAST = 5;
/** Média do preparo das últimas músicas com este modelo, em segundos; null = nunca usado aqui. */
export function averageSeconds(runs, modelId) {
  const last = runs.filter((r) => r.model === modelId && r.seconds > 0).sort((a, b) => b.at - a.at).slice(0, LAST);
  return last.length ? Math.round(last.reduce((s, r) => s + r.seconds, 0) / last.length) : null;
}

/** Última linha de separar.py: "OK mps 34.7". */
export function parseDone(line) {
  const m = /^OK (\w+)(?: (\d+(?:\.\d+)?))?$/.exec(String(line || '').trim());
  return m ? { device: m[1], seconds: Number(m[2]) || 0 } : null;
}

/** Resposta de separar.py --dispositivo: "DISPOSITIVO mps coro" (sem "coro": a biblioteca instalada não serve para ele). */
export function parseDevice(line) {
  const m = /^DISPOSITIVO (cuda|mps|cpu)( coro)?$/.exec(String(line || '').trim());
  return m ? { device: m[1], choir: Boolean(m[2]) } : null;
}

/** "Pronta em uns 30 s." ou "Pronta em cerca de 2 min."; vazio sem medida. */
export function prepText(seconds) {
  if (!(seconds > 0)) return '';
  if (seconds < 55) return `Pronta em uns ${Math.max(10, Math.round(seconds / 10) * 10)} s.`;
  return `Pronta em cerca de ${Math.round(seconds / 60) || 1} min.`;
}
