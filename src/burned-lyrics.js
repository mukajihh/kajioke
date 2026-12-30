// Reconhece vídeo de karaokê, que já traz a letra na imagem (spec 019). Puro.
// "Playback" e "instrumental" ficam de fora: costumam ter só o som, sem letra.
const KARAOKE = /karaok|videok|kara ?fun|sing ?king|singer!/i;

/** @param {{title?: string, channel?: string}} video */
export function hasBurnedLyrics({ title, channel } = {}) {
  return [title, channel].some((s) => KARAOKE.test(String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '')));
}
