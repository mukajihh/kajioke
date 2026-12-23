// Lógica pura do tom da música (spec 009), em semitons.

export const TONE_LIMIT = 6;

/** Inteiro entre −6 e +6; qualquer coisa inválida vira 0 (tom original). */
export function normalizeTone(tone) {
  const n = Math.round(Number(tone));
  if (!Number.isFinite(n)) return 0;
  return Math.max(-TONE_LIMIT, Math.min(TONE_LIMIT, n)) || 0;
}

/** Aplica { step } (soma ao atual) ou { tone } (valor absoluto). */
export function applyToneChange(tone, change = {}) {
  const cur = normalizeTone(tone);
  if (change.tone != null) return normalizeTone(change.tone);
  return normalizeTone(cur + normalizeTone(change.step));
}

// ---------- Tom original (spec 013) ----------
const MAJOR = ['Dó', 'Ré♭', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
const MINOR = ['Dó', 'Dó♯', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Si♭', 'Si'];
/** Abaixo disto a identificação erra demais: melhor não mostrar nada. */
export const KEY_MIN_CONFIDENCE = 0.5;

/** Lê a linha JSON de scripts/tom.py; null se não for um tom válido. */
export function parseKey(text) {
  let k;
  try { k = JSON.parse(text); } catch { return null; }
  if (!Number.isInteger(k?.tonic) || k.tonic < 0 || k.tonic > 11) return null;
  if (!['major', 'minor'].includes(k.mode) || !Number.isFinite(k.confidence)) return null;
  return { tonic: k.tonic, mode: k.mode, confidence: k.confidence };
}

/**
 * Nomes do tom a cada meio tom acima do original: [0] é o original, [1] meio tom acima, [11] meio tom abaixo.
 * null quando não há tom identificado com segurança.
 */
export function keyNames(key) {
  if (!key || !(key.confidence >= KEY_MIN_CONFIDENCE)) return null;
  const [names, mode] = key.mode === 'minor' ? [MINOR, 'menor'] : [MAJOR, 'maior'];
  return names.map((_, i) => `${names[(key.tonic + i) % 12]} ${mode}`);
}
