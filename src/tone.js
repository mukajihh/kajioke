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
