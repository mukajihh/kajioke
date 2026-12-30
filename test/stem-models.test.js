import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOIR_MODEL, averageSeconds, bandModels, fitsModel, parseDevice, parseDone, planModels, prepText } from '../src/stem-models.js';

test('padrão por computador: Rápido no Mac com Apple Silicon, o atual nos outros', () => {
  assert.equal(bandModels('mps')[0].id, 'fast');
  for (const d of ['cuda', 'cpu']) assert.equal(bandModels(d)[0].file, 'model_bs_roformer_ep_317_sdr_12.9755.ckpt');
});

test('planModels: o anterior atende enquanto o escolhido baixa, e há volta em caso de falha', () => {
  const [fast, detailed] = bandModels('mps');
  const plan = (chosen, ...files) => {
    const p = planModels({ device: 'mps', chosen, has: (f) => files.includes(f) });
    return [p.use.map((m) => m.id), p.download?.id ?? null];
  };
  assert.deepEqual(plan(null), [['fast'], null]);                                    // nada aqui: baixa o padrão e espera
  assert.deepEqual(plan(null, detailed.file), [['detailed'], 'fast']);               // quem já usava o Kajiokê
  assert.deepEqual(plan(null, fast.file, detailed.file), [['fast', 'detailed'], null]);
  assert.deepEqual(plan('detailed', fast.file), [['fast'], 'detailed']);
  assert.deepEqual(plan('detailed', detailed.file), [['detailed', 'fast'], null]);
  assert.deepEqual(plan('detailed'), [['detailed', 'fast'], null]);
  assert.deepEqual(plan('choir', fast.file), [['fast'], 'choir']);
  assert.deepEqual(plan('choir'), [['choir', 'fast'], null]);
  assert.deepEqual(plan('choir', CHOIR_MODEL.file, detailed.file), [['choir', 'fast', 'detailed'], null]);
  assert.deepEqual(plan('outro'), [['fast'], null]);
});

test('fitsModel: só trocar para o coro, ou sair dele, pede outro preparo', () => {
  assert.equal(fitsModel(undefined, undefined), true); // separada antes da spec 023
  assert.equal(fitsModel('detailed', 'fast'), true);
  assert.equal(fitsModel('fast', 'choir'), false);
  assert.equal(fitsModel('choir', 'choir'), true);
  assert.equal(fitsModel('choir', undefined), false);
});

test('tempo: média das últimas 5 do mesmo modelo, e nada sem medida', () => {
  const run = (model, seconds, at) => ({ model, seconds, at });
  assert.equal(averageSeconds([], 'fast'), null);
  assert.equal(averageSeconds([run('fast', 900, 0), ...[1, 2, 3, 4, 5].map((i) => run('fast', 30 + i, i)), run('choir', 60, 9)], 'fast'), 33);
  assert.equal(prepText(null), '');
  assert.equal(prepText(33), 'Pronta em uns\u00a030\u00a0s.');
  assert.equal(prepText(64), 'Pronta em cerca de\u00a01\u00a0min.');
  assert.equal(prepText(117), 'Pronta em cerca de\u00a02\u00a0min.');
});

test('respostas de separar.py', () => {
  assert.deepEqual(parseDone('OK mps 34.7'), { device: 'mps', seconds: 34.7 });
  assert.equal(parseDone('ERRO'), null);
  assert.deepEqual(parseDevice('DISPOSITIVO mps coro'), { device: 'mps', choir: true });
  assert.deepEqual(parseDevice('DISPOSITIVO cpu'), { device: 'cpu', choir: false });
  assert.equal(parseDevice('oi'), null);
});
