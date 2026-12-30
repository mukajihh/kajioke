import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENTLE_RATE, SEEK_IF_OFF, createTrackSync, createVideoClock, median } from '../src/stems-sync.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} longe de ${b}`);

/** Toca uma faixa contra um vídeo simulado e devolve os desvios reais e as velocidades usadas. */
function play({ report, seekLag = 0, startOff = 0, secs = 30 }) {
  const clock = createVideoClock();
  const sync = createTrackSync();
  let el = startOff;
  let busyUntil = 0;
  const out = [];
  let seeks = 0;
  for (let i = 0; i < secs * 25; i++) {
    const now = i / 25;
    clock.sample(report(now, i), now);
    if (i % 5 === 0 && now >= busyUntil) {
      const fix = sync.step(el, clock.time(now), now);
      if (fix.seekTo != null) { el = fix.seekTo; busyUntil = now + seekLag; seeks += 1; }
      out.push({ now, off: el - now, rate: fix.rate });
    }
    if (now >= busyUntil) el += out.at(-1).rate / 25;
  }
  return { out, seeks };
}

test('median ordena sem mexer na lista', () => {
  const v = [3, 1, 2];
  assert.equal(median(v), 2);
  assert.deepEqual(v, [3, 1, 2]);
  assert.equal(median([1, 2, 3, 4]), 2.5);
});

test('relógio do vídeo: leituras oscilando ou em degraus dão um tempo estável', () => {
  const jitter = createVideoClock();
  const steps = createVideoClock();
  assert.equal(jitter.time(0), null);
  for (let i = 0; i < 100; i++) {
    const now = i / 25;
    jitter.sample(now + (i % 2 ? 0.05 : -0.05), now);
    steps.sample(Math.floor(now * 4) / 4, now);
  }
  near(jitter.time(4), 4, 0.051);
  near(steps.time(4), 4, 0.04);
});

test('relógio do vídeo recomeça quando o vídeo trava ou muda de ponto', () => {
  const clock = createVideoClock();
  for (let i = 0; i < 30; i++) clock.sample(i / 25, i / 25);
  clock.sample(60, 2);
  near(clock.time(3), 61, 1e-9);
});

test('com o tempo do vídeo oscilando, a velocidade fica em 1 depois de alinhar (não muda o andamento)', () => {
  const noise = [0.05, -0.03, 0.01, -0.05, 0.04, -0.02, 0];
  for (const report of [(t, i) => t + noise[i % 7], (t) => Math.floor(t * 4) / 4]) {
    const { out, seeks } = play({ report });
    assert.equal(seeks, 0);
    for (const o of out) near(o.rate, 1, GENTLE_RATE + 1e-9);
    assert.ok(out.filter((o) => o.now > 10).every((o) => o.rate === 1));
    near(out.at(-1).off, 0, 0.05);
  }
});

test('desvio pequeno é corrigido devagar; grande, com um pulo', () => {
  const small = play({ report: (t) => t, startOff: -0.1 });
  assert.equal(small.seeks, 0);
  near(small.out.at(-1).off, 0, 0.03);
  const big = play({ report: (t) => t, startOff: SEEK_IF_OFF + 0.5 });
  assert.equal(big.seeks, 1);
  near(big.out.at(-1).off, 0, 0.03);
});

test('aprende a demora do pulo: o segundo já cai no lugar', () => {
  const { out, seeks } = play({ report: (t) => t, startOff: -1, seekLag: 0.4 });
  assert.equal(seeks, 2);
  near(out.at(-1).off, 0, 0.05);
});

test('a demora para começar a tocar não conta como demora do pulo', () => {
  const sync = createTrackSync();
  sync.start(0, 0);
  for (const t of [1, 1.2, 1.4]) sync.step(t - 0.1, t, t);
  assert.equal(sync.seek(5, 5).seekTo, 5);
});
