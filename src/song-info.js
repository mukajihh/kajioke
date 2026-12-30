// O que o título do vídeo diz sobre a música: artista, nome, versão e qual gravação (spec 018). Lógica pura.

const DASH = /\s+[-–—]\s+|\s*[-–—]\s+|\s+[-–—]\s*/;
const GROUP = /[[(【]([^\])】]*)[\])】]/g;
/** Aspas japonesas: nos clipes de lá, o nome da música vem entre elas (spec 021). */
const QUOTED = /^([^「『]*)[「『]([^」』]+)[」』](.*)$/;
/** Nos clipes coreanos, "Artista 'Música' MV". Com traço no título, as aspas são só enfeite. */
const QUOTED_NAME = /^(.*?\S)\s+['‘"“](.{2,})['’"”](?=\s|$)(.*)$/;
const FEAT = /\s(?:(?:ft|feat)\.?|part\.)\s.*?(?=\s[-–—]\s|\||$)/giu;
const NOT_ARTIST = /karaok|kara ?fun|\bsing(er|ing)?\b|sing ?king|\bcante|playback/i;

const word = (list) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
const NOISE = word([
  'official( music| lyric| hd)*( video| audio| clip| visuali[sz]er)', 'music video', 'm\\/v', 'mv', 'clipe oficial', 'v[ií]deo ?clipe( oficial)?',
  '(v[ií]deo|[aá]udio)( clipe)? oficial', '(v[ií]deo )?(com|e) letra', 'lyrics?( video)?', 'letra', 'legendado', 'h[dq]', '4k',
  '(\\d{4} )?(digital )?remaster(ed|izad[oa])?( \\d{4})?', '(tom|vers[aã]o) original', 'original version',
]);
const ONLY_NOISE = /^(official|oficial|v[ií]deo|clipe?|[aá]udio|original|m[uú]sica)$/i;
const KARAOKE = word(['(vers[aã]o )?karaok[eê]( version| vers[aã]o)?( com viol[aã]o)?', 'playback', 'instrumental( version)?', 'backing track', 'sem voz']);
const LIVE_PT = word(['ao vivo', 'en vivo']);
const LIVE_EN = word(['live']);
// Fora de parênteses, "live" pode ser parte do nome (Live Forever, Long Live): só vale com pista de que é a gravação.
const LIVE_EN_BARE = /(?<![\p{L}\p{N}])live(?=\s+(at|in|from|on|sessions?|version|performance|acoustic|\d{4})(?![\p{L}\p{N}]))|(?<=\S+\s+(?!(?:i|we|you|they|to|long|how|who)\s)\S+\s)live\s*$/giu;
const DVD = word(['dvd']); // sertanejo e pagode: DVD é sempre gravação de show
const ACOUSTIC = word(['ac[uú]stic[oa]', 'acoustic', 'unplugged']);
const VERSION_FILLER = /(?<![\p{L}\p{N}])(vers[aã]o|version|dvd|show|performance)(?![\p{L}\p{N}])/giu;
const LEADING = /^(?:(?:em|no|na|nos|nas|de|do|da|at|in|from|on|the)\s+)+/i;

/** Texto para comparar: sem acento, pontuação nem maiúscula. Vale para qualquer alfabeto. */
export function normalize(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()
    .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s:,;.·•/-]+|[\s:,;·•/-]+$/g, '').trim();
const CONNECTIVES = new Set(['e', 'and', 'y', 'x', 'the', 'feat', 'ft', 'part']);
const nameWords = (s) => {
  const all = normalize(s).split(' ').filter(Boolean);
  const main = all.filter((w) => !CONNECTIVES.has(w));
  return main.length ? main : all;
};

/** Mesmo artista? "Chitãozinho & Xororó" = "Chitaozinho e Xororo"; "Queen" = "Queen & David Bowie". */
export function sameArtist(a, b) {
  const x = nameWords(a); const y = nameWords(b);
  if (!x.length || !y.length) return false;
  const [few, many] = x.length <= y.length ? [x, new Set(y)] : [y, new Set(x)];
  return few.every((w) => many.has(w));
}

/** Nome da música sem parênteses nem o que vem depois do traço: "Índios (Ao Vivo)" e "Índios - Live" → "indios". */
const baseName = (s) => {
  const full = String(s ?? '');
  return normalize(full.replace(GROUP, ' ').split(DASH).find((p) => p.trim()) || full) || normalize(full);
};
export function sameTrack(a, b) {
  const x = baseName(a); const y = baseName(b);
  return Boolean(x) && (x === y || normalize(a) === normalize(b));
}

const cleanDetail = (s) => tidy(tidy(s.replace(NOISE, ' ').replace(VERSION_FILLER, ' ')).replace(LEADING, ''));

/**
 * Procura a versão num pedaço do título.
 * @param {boolean} loose pedaço à parte (entre parênteses ou depois de "|"): tudo que sobra descreve a gravação
 * @returns {null | {kind: string, word: string, detail: string, rest: string}} rest: o que não é versão
 */
function readVersion(text, loose) {
  const find = (re) => { re.lastIndex = 0; return re.exec(text); };
  let m = find(KARAOKE);
  if (m) return { kind: 'karaoke', word: 'karaoke', detail: '', rest: loose ? '' : tidy(text.replace(KARAOKE, ' ')) };
  let kind = 'live';
  m = find(LIVE_PT) || find(loose ? LIVE_EN : LIVE_EN_BARE);
  if (!m) { kind = 'acoustic'; m = find(ACOUSTIC); }
  if (!m) { kind = 'live'; m = find(DVD); }
  if (!m) return null;
  const before = text.slice(0, m.index);
  const after = text.slice(m.index + m[0].length);
  const detail = [loose ? before : '', after].map(cleanDetail).filter(Boolean).join(' ');
  return { kind, word: /^dvd$/i.test(m[0].trim()) ? 'ao vivo' : m[0].trim().toLowerCase(), detail, rest: loose ? '' : tidy(before.replace(VERSION_FILLER, ' ')) };
}

const RANK = { normal: 0, acoustic: 1, live: 2, karaoke: 3 };
const better = (a, b) => (RANK[b.kind] > RANK[a.kind] || (b.kind === a.kind && b.detail && !a.detail) ? b : a);
const NORMAL = Object.freeze({ kind: 'normal', word: '', detail: '' });

/** Versão de uma letra do acervo, pelo nome da música e do disco. */
export function versionOf(track, album = '') {
  let v = NORMAL;
  const parts = [...String(track ?? '').matchAll(GROUP)].map((m) => m[1]);
  parts.push(...String(track ?? '').replace(GROUP, ' ').split(DASH).slice(1), String(album ?? ''));
  for (const p of parts) { const r = readVersion(p, true); if (r) v = better(v, r); }
  return { kind: v.kind, detail: v.detail };
}

/**
 * @param {{title: string, channel?: string}} video
 * @returns {{artist: string, track: string, artistFrom: 'title'|'channel'|'', version: {kind: 'normal'|'live'|'acoustic'|'karaoke', word: string, detail: string}}}
 *   artistFrom 'channel' é só um palpite: o canal pode ser de um fã.
 */
export function parseSong({ title, channel = '' }) {
  let version = NORMAL;
  const see = (r) => { if (r) version = better(version, { kind: r.kind, word: r.word, detail: r.detail }); return r; };

  const unquoted = String(title ?? '').replace(/#\S+/g, ' ').replace(/｜/g, '|')
    .replace(GROUP, (_all, inside) => { see(readVersion(inside, true)); return ' '; })
    .replace(FEAT, ' ');
  const quoted = QUOTED.exec(unquoted) || (DASH.test(unquoted) || unquoted.includes('|') ? null : QUOTED_NAME.exec(unquoted));
  let main = unquoted;
  if (quoted) { // "YOASOBI「アイドル」 Official Music Video"
    const [, before, name, after] = quoted;
    see(readVersion(after, true));
    // "米津玄師 - Lemon「アンナチュラル」": a música já está antes, e o que vem entre aspas é outra coisa.
    main = DASH.test(before.trim()) ? before : [tidy(before), name].filter(Boolean).join(' - ');
  }
  main = main.replace(/[“”"]/g, '');
  const [first, ...extras] = main.split('|').map((s) => s.trim()).filter(Boolean);
  const channelName = NOT_ARTIST.test(channel) ? '' : String(channel).replace(/\s*-\s*(topic|t[oó]pico)$/i, '').replace(/VEVO$/, '').trim();
  if (NOT_ARTIST.test(channel)) see({ kind: 'karaoke', word: 'karaoke', detail: '' });

  let segments = [];
  // "Queen-Bohemian Rhapsody": sem espaços, só separa se a primeira parte for o dono do canal.
  const tight = /^([^-]+)-(.+)$/.exec(first || '');
  const cut = tight && !DASH.test(first) && channelName && sameArtist(tight[1], channelName) ? tight.slice(1) : (first || '').split(DASH);
  const split = cut.map((s) => tidy(s.replace(NOISE, ' '))).filter((s) => s && !ONLY_NOISE.test(s));
  for (const s of split) {
    const v = readVersion(s, false);
    // "Artista - Live in the Moment": tirar isto deixaria só o artista, então é o nome da música.
    const isName = v && !v.rest && v.kind !== 'karaoke' && split.length === 2 && channelName && sameArtist(split.find((o) => o !== s), channelName);
    if (!v || isName) { segments.push(s); continue; }
    see(v);
    if (v.rest) segments.push(v.rest);
  }
  const names = [];
  for (const e of extras) if (!see(readVersion(e, true))) names.push(tidy(e.replace(NOISE, ' ')));
  // "Artista | Música | Ao Vivo"
  if (segments.length === 1 && names[0] && channelName && sameArtist(segments[0], channelName)) segments.push(names[0]);
  if (!segments.length) segments = [tidy(main.replace(/\|/g, ' ')) || String(title ?? '').trim()];

  if (segments.length === 1) return { artist: channelName, track: segments[0], artistFrom: channelName ? 'channel' : '', version };
  const last = segments.at(-1);
  const reversed = channelName && sameArtist(last, channelName) && !sameArtist(segments[0], channelName);
  // "Artista - Música - Villa Mix Goiânia 2017": o que sobra depois dos dois descreve a gravação.
  const [artist, track, ...others] = reversed ? [last, ...segments.slice(0, -1)] : segments;
  const more = cleanDetail(others.join(' '));
  if (more && ['live', 'acoustic'].includes(version.kind)) version = { ...version, detail: tidy(`${more} ${version.detail}`) };
  return { artist, track, artistFrom: 'title', version };
}

/** Remix, acelerada etc.: mesmo com a mesma duração, o tempo da letra é outro. */
export const isRemix = (s) => /(?<![\p{L}\p{N}])(remix|lo-?fi|sped up|speed up|slowed|nightcore)(?![\p{L}\p{N}])/iu.test(String(s ?? ''));

/** Buscas da mais específica para a mais genérica, sem repetição: { q } ou { track, artist }. */
export function lyricsQueries({ artist, track, version }) {
  // A busca exige todas as palavras: "&" num lugar e "e" no outro não podem atrapalhar.
  const who = nameWords(artist).join(' ');
  const lead = nameWords(String(artist).split(/\s*(?:,|&|\+|\/)\s*|\s+(?:e|and|x|y)\s+/i)[0]).join(' ');
  // "SHINee 샤이니": o acervo costuma ter só um dos nomes.
  const latin = nameWords(artist).filter((w) => /^[\p{Script=Latin}\d]+$/u.test(w)).join(' ');
  const what = normalize(track);
  const { word: w, detail } = version;
  const levels = [
    detail && [who, what, w, detail],
    w && [who, what, w],
    { track, artist },
    [who, what],
    latin && [latin, what],
    [lead, what],
    [what],
  ];
  const seen = new Set();
  const out = [];
  for (const l of levels) {
    if (!l) continue;
    if (!Array.isArray(l)) { if (artist && track) out.push(l); continue; }
    const q = normalize(l.filter(Boolean).join(' '));
    if (q && !seen.has(q)) { seen.add(q); out.push({ q }); }
  }
  return out;
}
