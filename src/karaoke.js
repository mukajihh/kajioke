// O vídeo é uma versão sem a voz (karaokê, playback ou instrumental)? Se a letra está na imagem, quem diz é burned-lyrics.js. Puro: roda no Node e no navegador.
const KARAOKE_RE = /karaok|playback|instrumental|sing ?king|kara ?fun|singer!|backing track|sem voz|no vocals?/i;

/** @param {{title?: string, channel?: string}} video */
export const isKaraoke = (video) => KARAOKE_RE.test(String(video?.title || '')) || KARAOKE_RE.test(String(video?.channel || ''));
