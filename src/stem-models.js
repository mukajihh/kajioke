// Modelos que separam a voz da banda, e qual usar em cada computador (spec 023). Puro.

const FAST = { id: 'fast', name: 'Rápido', file: 'UVR-MDX-NET-Voc_FT.onnx', mb: 67 };
const DETAILED_APPLE = { id: 'detailed', name: 'Detalhado', file: 'vocals_mel_band_roformer.ckpt', mb: 913 };
const DETAILED = { id: 'detailed', name: 'Detalhado', file: 'model_bs_roformer_ep_317_sdr_12.9755.ckpt', mb: 639 };
export const CHOIR_MODEL = { id: 'choir', name: 'Com coro', file: 'mel_band_roformer_karaoke_gabox.ckpt', mb: 913 };

export const MODEL_IDS = ['fast', 'detailed', 'choir'];

/** Modelos de "só a banda" neste computador, o padrão primeiro. Fora do Mac, o padrão espera o teste no Windows (T008). */
export function bandModels(device) {
  return device === 'mps' ? [FAST, DETAILED_APPLE] : [DETAILED, FAST];
}

/**
 * Modelos a tentar, em ordem: o escolhido, o padrão do computador e outro que já esteja aqui, para não baixar nada à toa.
 * @param {{device: string, chosen?: string|null, has: (file: string) => boolean}} o chosen: 'fast', 'detailed' ou 'choir'
 * @returns {{use: object[], download: object|null}} download: baixar por trás, porque outro já serve por enquanto
 */
export function planModels({ device, chosen, has }) {
  const all = bandModels(device);
  const first = [...all, CHOIR_MODEL].find((m) => m.id === chosen) || all[0];
  const here = [first, ...all].filter((m, i, list) => list.indexOf(m) === i && has(m.file));
  if (here.length && !here.includes(first)) return { use: here, download: first };
  return { use: [...new Set([first, all[0], ...here])], download: null };
}

/** As faixas guardadas servem para o modelo escolhido? Só o coro muda o que se ouve: os outros valem um pelo outro. */
export const fitsModel = (model, chosen) => (model === CHOIR_MODEL.id) === (chosen === CHOIR_MODEL.id);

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

/** "Pronta em uns 30 s." ou "Pronta em cerca de 2 min."; vazio sem medida. O número não se separa da unidade na quebra de linha. */
export function prepText(seconds) {
  if (!(seconds > 0)) return '';
  if (seconds < 55) return `Pronta em uns\u00a0${Math.max(10, Math.round(seconds / 10) * 10)}\u00a0s.`;
  return `Pronta em cerca de\u00a0${Math.round(seconds / 60) || 1}\u00a0min.`;
}
