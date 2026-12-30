// Lógica pura da sincronia das faixas de voz e banda com o vídeo (specs 007 e 009), em segundos.
// Regra: quem ouve não pode notar a correção. Nada de mudar a velocidade mais que GENTLE_RATE.

export const GENTLE_RATE = 0.01;  // 1%: abaixo do que se percebe como mudança de andamento
export const START_FIX = 0.03;    // desvio que começa a correção suave
export const STOP_FIX = 0.01;     // desvio em que ela termina
export const SEEK_IF_OFF = 0.15;  // acima disso, pula direto para o ponto certo
const SEEK_EVERY = 2;             // intervalo mínimo entre dois pulos automáticos
const TRACK_SAMPLES = 3;
const CLOCK_SAMPLES = 25;
const CLOCK_JUMP = 0.3;           // o vídeo travou ou mudou de ponto: a estimativa recomeça

export function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/**
 * Relógio estável do vídeo. O tempo que o player informa oscila ou anda em degraus; seguir cada leitura
 * faria a música acelerar e frear. Aqui vale a mediana das leituras novas, projetada até agora.
 */
export function createVideoClock() {
  let diffs = []; // tempo informado − relógio do computador
  let last = null;
  return {
    reset() { diffs = []; last = null; },
    /** Leitura repetida é ignorada: num relógio em degraus, só a que acabou de mudar está certa. */
    sample(reported, now) {
      if (reported === last) return;
      last = reported;
      const diff = reported - now;
      if (diffs.length && Math.abs(diff - median(diffs)) > CLOCK_JUMP) diffs = [];
      diffs.push(diff);
      if (diffs.length > CLOCK_SAMPLES) diffs.shift();
    },
    /** Tempo do vídeo agora; null antes da primeira leitura. */
    time(now) { return diffs.length ? median(diffs) + now : null; },
  };
}

/** Decide como manter uma faixa junto do vídeo e aprende quanto o navegador demora para pular. */
export function createTrackSync() {
  let offs = [];
  let rate = 1;
  let lag = 0;         // quanto a faixa ficou para trás no último pulo
  let seekAt = -Infinity;
  let learning = false;
  const seek = (target, now) => {
    offs = []; rate = 1; seekAt = now; learning = true;
    return { seekTo: target + lag, rate };
  };
  return {
    seek,
    /** Faixa parada que vai tocar: a demora aqui é outra (carregar, dar o play), então não conta para os pulos. */
    start(target, now) {
      offs = []; rate = 1; seekAt = now; learning = false;
      return { seekTo: target, rate };
    },
    /** @returns {{seekTo?: number, rate: number}} o que fazer com a faixa agora */
    step(current, target, now) {
      offs.push(current - target);
      if (offs.length > TRACK_SAMPLES) offs.shift();
      if (offs.length < TRACK_SAMPLES) return { rate };
      const off = median(offs);
      if (learning) { learning = false; lag = Math.max(0, Math.min(1, lag - off)); }
      if (Math.abs(off) > SEEK_IF_OFF && now - seekAt >= SEEK_EVERY) return seek(target, now);
      if (rate !== 1 && (Math.abs(off) < STOP_FIX || (off > 0) === (rate > 1))) rate = 1;
      else if (Math.abs(off) > START_FIX) rate = off > 0 ? 1 - GENTLE_RATE : 1 + GENTLE_RATE;
      return { rate };
    },
  };
}
