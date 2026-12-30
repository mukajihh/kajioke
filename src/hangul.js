// Coreano em alfabeto ocidental (spec 021). Lógica pura, sem dicionário: o hangul diz o som.
// Segue a romanização revisada, com as mudanças de som entre sílabas que se ouvem no canto: 좋아 → "joa", 독립 → "dongnip".

const ONSETS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const CODAS = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const ONSET_ROMAN = { ㄱ: 'g', ㄲ: 'kk', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h' };
const VOWELS = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const I = VOWELS.indexOf('i');
/** Som da consoante final quando nada a muda. */
const CODA_ROMAN = { ' ': '', ㄱ: 'k', ㄲ: 'k', ㄳ: 'k', ㄴ: 'n', ㄵ: 'n', ㄶ: 'n', ㄷ: 't', ㄹ: 'l', ㄺ: 'k', ㄻ: 'm', ㄼ: 'l', ㄽ: 'l', ㄾ: 'l', ㄿ: 'p', ㅀ: 'l', ㅁ: 'm', ㅂ: 'p', ㅄ: 'p', ㅅ: 't', ㅆ: 't', ㅇ: 'ng', ㅈ: 't', ㅊ: 't', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: '' };
/** Antes de vogal, a consoante dupla se divide: 읽어 → il-geo. */
const SPLIT = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅄ: 'ㅂㅅ' };
/** Com o som de "h" do lado, a consoante fica forte: 축하 → chuka, 좋다 → jota. */
const STRONG = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const WITH_H = { ㄱ: ' ㅋ', ㄺ: 'ㄹㅋ', ㄷ: ' ㅌ', ㅅ: ' ㅌ', ㅆ: ' ㅌ', ㅌ: ' ㅌ', ㅊ: ' ㅌ', ㅂ: ' ㅍ', ㄼ: 'ㄹㅍ', ㅈ: ' ㅊ', ㄵ: 'ㄴㅊ', ㅄ: ' ㅍ' };
const NASAL = { k: 'ㅇ', t: 'ㄴ', p: 'ㅁ' };

/** Consoante final e a consoante que abre a sílaba seguinte, como são cantadas. */
function join(coda, onset, vowel) {
  if (coda === ' ') return [coda, onset];
  if (onset === 'ㅇ') {
    if (coda === 'ㅇ') return [coda, onset];
    if (coda === 'ㅎ') return [' ', 'ㅇ'];
    if (coda === 'ㄶ') return [' ', 'ㄴ'];
    if (coda === 'ㅀ') return [' ', 'ㄹ'];
    const [stays, moves] = SPLIT[coda] || ` ${coda}`;
    if (vowel === I && moves === 'ㄷ') return [stays, 'ㅈ']; // 굳이 → guji
    if (vowel === I && moves === 'ㅌ') return [stays, 'ㅊ']; // 같이 → gachi
    return [stays, moves];
  }
  if (onset === 'ㅎ' && WITH_H[coda]) return vowel === I && coda === 'ㄷ' ? [' ', 'ㅊ'] : [...WITH_H[coda]]; // 닫히다 → dachida
  if (/[ㅎㄶㅀ]/.test(coda)) {
    const rest = { ㅎ: ' ', ㄶ: 'ㄴ', ㅀ: 'ㄹ' }[coda];
    if (STRONG[onset]) return [rest, STRONG[onset]];
    if (onset === 'ㅅ') return [rest, 'ㅆ'];
    if (coda === 'ㅎ') return onset === 'ㄴ' ? ['ㄴ', 'ㄴ'] : [' ', onset];
    coda = rest;
  }
  if (coda === 'ㄺ' && onset === 'ㄱ') return ['ㄹ', onset]; // 읽고 → ilgo
  const sound = CODA_ROMAN[coda];
  if (NASAL[sound] && /[ㄴㅁㄹ]/.test(onset)) return [NASAL[sound], onset === 'ㄹ' ? 'ㄴ' : onset]; // 국물 → gungmul
  if (/^(m|ng)$/.test(sound) && onset === 'ㄹ') return [coda, 'ㄴ']; // 종로 → jongno
  if ((sound === 'n' && onset === 'ㄹ') || (sound === 'l' && /[ㄴㄹ]/.test(onset))) return ['ㄹ', 'LL']; // 신라 → silla
  return [coda, onset];
}

export const HANGUL = /[\uac00-\ud7a3]/;

/** Sílabas de uma palavra em hangul → o romaji de cada uma: "사랑해" → ["sa", "rang", "hae"]. */
export function romanizeHangul(word) {
  const parts = [...word].map((c) => {
    const n = c.charCodeAt(0) - 0xac00;
    return { onset: ONSETS[Math.floor(n / 588)], vowel: Math.floor((n % 588) / 28), coda: CODAS[n % 28] };
  });
  for (let i = 0; i < parts.length - 1; i++) {
    const next = parts[i + 1];
    [parts[i].coda, next.onset] = join(parts[i].coda, next.onset, next.vowel);
  }
  return parts.map((p) => (p.onset === 'LL' ? 'l' : ONSET_ROMAN[p.onset]) + VOWELS[p.vowel] + CODA_ROMAN[p.coda]);
}
