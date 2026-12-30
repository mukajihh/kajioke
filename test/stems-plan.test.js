import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MIX, GUIDE_VOCALS, normalizeMix, applyMixChange, wantedStems, pickNext, pickNextKey, pruneList, parseProgress, separationProgress, publicStatuses,
} from '../src/stems-plan.js';

const item = (videoId, sound = 'band') => ({ id: `i-${videoId}`, video: { videoId }, sound });

test('normalizeMix limita e arredonda; inválido volta ao padrão', () => {
  assert.deepEqual(normalizeMix(undefined), DEFAULT_MIX);
  assert.deepEqual(normalizeMix({ vocals: 1.7, band: -2, original: 3 }), { vocals: 1, band: 0, original: 1 });
  assert.deepEqual(normalizeMix({ vocals: 0.333, band: 'x' }), { vocals: 0.35, band: 1, original: 1 });
});

test('applyMixChange muda só o que veio e alterna a voz guia', () => {
  assert.deepEqual(applyMixChange({ vocals: 0, band: 1 }, { band: 0.5 }), { vocals: 0, band: 0.5, original: 1 });
  assert.deepEqual(applyMixChange({ vocals: 0, band: 1 }, { guide: true }), { vocals: GUIDE_VOCALS, band: 1, original: 1 });
  assert.deepEqual(applyMixChange({ vocals: 0.6, band: 1, original: 0.4 }, { guide: true }), { vocals: 0, band: 1, original: 0.4 });
});

test('volume da música original (spec 014) não mexe em voz e banda', () => {
  assert.deepEqual(applyMixChange({ vocals: 0.25, band: 0.8 }, { original: 0.3 }), { vocals: 0.25, band: 0.8, original: 0.3 });
  assert.equal(applyMixChange({ original: 0.3 }, { original: 0 }).original, 0);
});

test('wantedStems: atual primeiro, sem repetir, ignora ids inválidos', () => {
  const state = { player: { current: item('aaaaaaaaaaa') }, queue: [item('bbbbbbbbbbb'), item('aaaaaaaaaaa'), item('bad')] };
  assert.deepEqual(wantedStems(state), ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
  assert.deepEqual(wantedStems({ player: { current: null }, queue: [] }), []);
  // áudio original: não separa
  assert.deepEqual(wantedStems({ player: { current: item('aaaaaaaaaaa', 'original') }, queue: [item('bbbbbbbbbbb')] }), ['bbbbbbbbbbb']);
});

test('wantedStems: a mesma música só com a banda e com coro são dois preparos (spec 023)', () => {
  const state = { player: { current: item('aaaaaaaaaaa', 'choir') }, queue: [item('aaaaaaaaaaa'), item('aaaaaaaaaaa', 'choir')] };
  assert.deepEqual(wantedStems(state), ['aaaaaaaaaaa~coro', 'aaaaaaaaaaa']);
});

test('wantedStems prepara por último as músicas de quem está ausente (spec 022)', () => {
  const by = (singer, id) => ({ ...item(id), singer });
  const state = { player: { current: null }, queue: [by('Ana', 'aaaaaaaaaaa'), by('Bia', 'bbbbbbbbbbb')], away: [{ singer: 'Ana' }] };
  assert.deepEqual(wantedStems(state), ['bbbbbbbbbbb', 'aaaaaaaaaaa']);
});

test('pickNext pega o primeiro sem status', () => {
  assert.equal(pickNext(['a', 'b', 'c'], { a: { status: 'ready' }, b: { status: 'error' } }), 'c');
  assert.equal(pickNext(['a'], { a: { status: 'separating' } }), null);
});

test('pickNextKey pega a primeira pronta que ainda não teve o tom procurado (spec 013)', () => {
  const statuses = { a: { status: 'ready' }, b: { status: 'error' }, c: { status: 'ready' }, d: { status: 'ready' } };
  assert.equal(pickNextKey(['a', 'b', 'c', 'd'], statuses, { a: null }), 'c'); // null: já tentou
  assert.equal(pickNextKey(['a', 'b'], statuses, { a: { tonic: 0 } }), null);
});

test('pruneList apaga os mais antigos fora da fila até caber', () => {
  const entries = [
    { id: 'old', bytes: 50, usedAt: 1 },
    { id: 'queued', bytes: 50, usedAt: 0 },
    { id: 'mid', bytes: 50, usedAt: 2 },
    { id: 'new', bytes: 50, usedAt: 3 },
  ];
  assert.deepEqual(pruneList(entries, 100, ['queued']), ['old', 'mid']);
  assert.deepEqual(pruneList(entries, 1000), []);
});

test('parseProgress entende o script e o yt-dlp', () => {
  assert.equal(parseProgress('PROGRESSO 40'), 40);
  assert.equal(parseProgress('[download]  42.7% of 4.15MiB'), 43);
  assert.equal(parseProgress(' 45%|####5     | 29/64 [00:15<00:18,  1.92it/s]'), 45);
  assert.equal(parseProgress('qualquer coisa'), null);
});

test('publicStatuses filtra para a fila', () => {
  assert.deepEqual(publicStatuses({ a: { status: 'ready' }, z: { status: 'ready' } }, ['a', 'b']), { a: { status: 'ready' } });
});

test('separationProgress: baixar o modelo não mostra 100% antes de a separação terminar', () => {
  const read = separationProgress();
  const lines = ['PROGRESSO 5', ' 50%|##| 320M/640M', '100%|##| 640M/640M', 'PROGRESSO 20', '  0%| | 0/64', ' 50%|##| 32/64', '100%|##| 64/64', 'PROGRESSO 100'];
  assert.deepEqual(lines.map(read), [5, 13, 20, 20, 20, 58, 95, 100]);
  assert.equal(read('uma linha qualquer'), null);
});
