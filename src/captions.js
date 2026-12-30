// Legenda do YouTube no lugar da letra (spec 018). Puro: roda no Node e no navegador.
import { hasBurnedLyrics } from './burned-lyrics.js';
import { isKaraoke } from './karaoke.js';

const base = (lang) => String(lang || '').toLowerCase().split('-')[0];

/**
 * Normaliza a lista de legendas de um vídeo, venha do servidor ou do player da TV.
 * A automática só aparece se não houver outra no mesmo idioma, e o idioma dela é o idioma cantado.
 * @returns {{lang: string, name: string, auto: boolean, original: boolean}[]}
 */
export function cleanTracks(list) {
  const all = (Array.isArray(list) ? list : []).slice(0, 100)
    .map((t) => ({ lang: String(t?.lang || '').slice(0, 20), name: String(t?.name || t?.lang || '').slice(0, 60), auto: Boolean(t?.auto) }))
    .filter((t) => /^[a-z]{2,3}([-_.][\w-]+)*$/i.test(t.lang));
  const sung = base(all.find((t) => t.auto)?.lang);
  const out = [];
  for (const t of [...all.filter((x) => !x.auto), ...all.filter((x) => x.auto)]) {
    if (out.some((o) => o.lang === t.lang || (t.auto && base(o.lang) === base(t.lang)))) continue;
    out.push({ ...t, original: Boolean(sung) && base(t.lang) === sung });
  }
  return out;
}

/**
 * A legenda escolhida; sem escolha, a do idioma cantado. Quando o YouTube não diz qual é ele,
 * muitas traduções indicam música em inglês; com poucas, vale português e depois a primeira.
 */
export function pickTrack(tracks, lang) {
  const list = tracks || [];
  return list.find((t) => lang && t.lang === lang) || list.find((t) => t.original)
    || (list.length > 3 && list.find((t) => base(t.lang) === 'en')) || list.find((t) => base(t.lang) === 'pt') || list[0] || null;
}

/**
 * Legenda que deve aparecer para este item, ou null. Sem escolha da pessoa, ela entra quando a letra não foi encontrada.
 * Não entra sozinha em karaokê com a letra na imagem, que ela cobriria. Em playback ou instrumental,
 * só a automática fica de fora: sem voz para ouvir, ela sai errada.
 * @param {{allowAuto?: boolean}} [o] false = o admin desligou a entrada sozinha (spec 024)
 */
export function captionFor(item, { allowAuto = true } = {}) {
  if (!item?.captions?.length) return null;
  const auto = allowAuto && !item.lyricsSource && ['none', 'error'].includes(item.lyricsStatus) && !hasBurnedLyrics(item.video);
  if (item.lyricsSource !== 'youtube' && !auto) return null;
  const track = pickTrack(item.captions, item.captionLang);
  return auto && track.auto && isKaraoke(item.video) ? null : track;
}

export const captionLabel = (t) => (t ? `${t.name.replace(/\s*\((auto|gerad|ger)[^)]*\)$/i, '')}${t.auto ? ', automática' : ''}` : '');
