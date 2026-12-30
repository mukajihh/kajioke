// O vídeo já é uma versão karaokê, com a letra na imagem e sem a voz? Puro: roda no Node e no navegador.
const KARAOKE_RE = /karaok|playback|instrumental|sing ?king|kara ?fun|singer!|backing track|sem voz|no vocals?/i;

/** @param {{title?: string, channel?: string}} video */
export const isKaraoke = (video) => KARAOKE_RE.test(String(video?.title || '')) || KARAOKE_RE.test(String(video?.channel || ''));
