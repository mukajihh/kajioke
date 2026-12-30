import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { averageSeconds, bandModels, choirByDefault, parseDevice, parseDone, parseStemKey, planModels, prepText, soundOf, stemKey } from '../src/stem-models.js';

const ID = 'cxSzri346W0';

test('soundOf aceita o formato antigo e recusa o que não conhece', () => {
  assert.equal(soundOf({ sound: 'choir' }), 'choir');
  assert.equal(soundOf({ separate: true }), 'band');
  assert.equal(soundOf({ sound: 'x' }), 'original');
  assert.equal(soundOf(null), 'original');
});

test('stemKey: a banda fica na pasta de sempre e o coro em outra', () => {
  assert.equal(stemKey(ID, 'band'), ID);
  assert.equal(stemKey(ID, 'choir'), `${ID}~coro`);
  assert.equal(stemKey(ID, 'original'), null);
  assert.equal(stemKey('../etc/pass', 'band'), null);
  assert.deepEqual(parseStemKey(`${ID}~coro`), { videoId: ID, sound: 'choir' });
  assert.deepEqual(parseStemKey(ID), { videoId: ID, sound: 'band' });
  for (const bad of ['../etc/pass', '~coro', `${ID}~x`, '', null]) assert.equal(parseStemKey(bad), null);
});

test('as telas usam a mesma chave que o servidor', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(new URL('../public/shared.js', import.meta.url), 'utf8'), { window });
  for (const sound of ['band', 'choir', 'original']) assert.equal(window.K.stemKey({ sound, video: { videoId: ID } }), stemKey(ID, sound));
});

test('padrão por computador: Rápido no Mac com Apple Silicon, o atual nos outros', () => {
  assert.equal(bandModels('mps')[0].id, 'fast');
  for (const d of ['cuda', 'cpu']) assert.equal(bandModels(d)[0].file, 'model_bs_roformer_ep_317_sdr_12.9755.ckpt');
  assert.deepEqual(['mps', 'cuda', 'cpu'].map(choirByDefault), [true, true, false]);
});

test('planModels: o anterior atende enquanto o escolhido baixa, e há volta em caso de falha', () => {
  const [fast, detailed] = bandModels('mps');
  const plan = (chosen, ...files) => {
    const p = planModels('band', { device: 'mps', chosen, has: (f) => files.includes(f) });
    return [p.use.map((m) => m.id), p.download?.id ?? null];
  };
  assert.deepEqual(plan(null), [['fast'], null]);                                    // nada aqui: baixa o padrão e espera
  assert.deepEqual(plan(null, detailed.file), [['detailed'], 'fast']);               // quem já usava o Kajiokê
  assert.deepEqual(plan(null, fast.file, detailed.file), [['fast', 'detailed'], null]);
  assert.deepEqual(plan('detailed', fast.file), [['fast'], 'detailed']);
  assert.deepEqual(plan('detailed', detailed.file), [['detailed', 'fast'], null]);
  assert.deepEqual(plan('detailed'), [['detailed', 'fast'], null]);
  assert.deepEqual(planModels('choir', { device: 'cpu', has: () => false }).use.map((m) => m.id), ['choir']);
});

test('tempo: média das últimas 5 do mesmo modelo, e nada sem medida', () => {
  const run = (model, seconds, at) => ({ model, seconds, at });
  assert.equal(averageSeconds([], 'fast'), null);
  assert.equal(averageSeconds([run('fast', 900, 0), ...[1, 2, 3, 4, 5].map((i) => run('fast', 30 + i, i)), run('choir', 60, 9)], 'fast'), 33);
  assert.equal(prepText(null), '');
  assert.equal(prepText(33), 'Pronta em uns 30 s.');
  assert.equal(prepText(64), 'Pronta em cerca de 1 min.');
  assert.equal(prepText(117), 'Pronta em cerca de 2 min.');
});

test('respostas de separar.py', () => {
  assert.deepEqual(parseDone('OK mps 34.7'), { device: 'mps', seconds: 34.7 });
  assert.equal(parseDone('ERRO'), null);
  assert.deepEqual(parseDevice('DISPOSITIVO mps coro'), { device: 'mps', choir: true });
  assert.deepEqual(parseDevice('DISPOSITIVO cpu'), { device: 'cpu', choir: false });
  assert.equal(parseDevice('oi'), null);
});
