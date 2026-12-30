import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectTools, StemsService } from '../src/stems.js';

test('sem ferramentas, a separação fica desligada e não faz nada', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-stems-'));
  const saved = process.env.KARAOKE_PYTHON;
  process.env.KARAOKE_PYTHON = path.join(root, 'nao-existe', 'python');
  try {
    const d = detectTools(root);
    assert.equal(d.enabled, false);
    assert.match(d.reason, /Python/);
    assert.match(d.reason, /instalar-separacao/);

    let changes = 0;
    const svc = new StemsService({ root, dir: path.join(root, 'stems'), onChange: () => changes++ });
    svc.sync(['dQw4w9WgXcQ']);
    assert.equal(svc.running, null);
    assert.equal(changes, 0);
    assert.deepEqual(svc.publicState().items, {});
    assert.equal(svc.publicState().enabled, false);
  } finally {
    if (saved === undefined) delete process.env.KARAOKE_PYTHON; else process.env.KARAOKE_PYTHON = saved;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('faixas já separadas no cache são reconhecidas como prontas', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-stems-'));
  const fake = path.join(root, 'fake.exe');
  fs.writeFileSync(fake, '');
  const env = { KARAOKE_YTDLP: fake, KARAOKE_FFMPEG: fake, KARAOKE_PYTHON: fake };
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    const dir = path.join(root, 'stems');
    fs.mkdirSync(path.join(dir, 'dQw4w9WgXcQ'), { recursive: true });
    for (const s of ['vocals', 'instrumental']) fs.writeFileSync(path.join(dir, 'dQw4w9WgXcQ', `${s}.ogg`), 'x');
    fs.writeFileSync(path.join(dir, 'dQw4w9WgXcQ', 'meta.json'), JSON.stringify({ key: { tonic: 0, mode: 'major', confidence: 0.1 } }));
    fs.mkdirSync(path.join(dir, 'incompleto1'), { recursive: true });
    const svc = new StemsService({ root, dir });
    assert.equal(svc.enabled, true);
    assert.equal(svc.isReady('dQw4w9WgXcQ'), true);
    assert.equal(svc.isReady('incompleto1'), false);
    svc.sync(['dQw4w9WgXcQ']); // pronto e com o tom já procurado: nada a processar
    assert.equal(svc.running, null);
    assert.deepEqual(svc.publicState().items, { dQw4w9WgXcQ: { status: 'ready' } });
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('tom original: vem do meta.json e, se a identificação falhar, a música continua pronta (spec 013)', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-stems-'));
  const fake = path.join(root, 'nao-executa');
  fs.writeFileSync(fake, '');
  const env = { KARAOKE_YTDLP: fake, KARAOKE_FFMPEG: fake, KARAOKE_PYTHON: fake };
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    const dir = path.join(root, 'stems');
    const add = (id, meta) => {
      fs.mkdirSync(path.join(dir, id), { recursive: true });
      for (const s of ['vocals', 'instrumental']) fs.writeFileSync(path.join(dir, id, `${s}.ogg`), 'x');
      fs.writeFileSync(path.join(dir, id, 'meta.json'), JSON.stringify(meta));
    };
    add('aaaaaaaaaaa', { key: { tonic: 9, mode: 'minor', confidence: 0.65 } });
    add('bbbbbbbbbbb', {});
    let done;
    const finished = new Promise((r) => { done = r; });
    const svc = new StemsService({ root, dir, onChange: done, log: { log() {}, warn() {} } });
    svc.sync(['aaaaaaaaaaa', 'bbbbbbbbbbb']);
    assert.equal(svc.running.id, 'bbbbbbbbbbb');
    const { items } = svc.publicState();
    assert.equal(items.aaaaaaaaaaa.keys[0], 'Lá menor');
    assert.deepEqual(items.bbbbbbbbbbb, { status: 'ready' });
    await finished;
    await new Promise((r) => setImmediate(r));
    assert.equal(svc.isReady('bbbbbbbbbbb'), true);
    assert.equal(svc.running, null); // não tenta de novo
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('tempo das palavras: reaproveita o que está guardado e não segura nada se o modelo faltar (spec 015)', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-stems-'));
  const fake = path.join(root, 'nao-executa');
  fs.writeFileSync(fake, '');
  const env = { KARAOKE_YTDLP: fake, KARAOKE_FFMPEG: fake, KARAOKE_PYTHON: fake };
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    const id = 'aaaaaaaaaaa';
    const dir = path.join(root, 'stems');
    fs.mkdirSync(path.join(dir, id), { recursive: true });
    for (const s of ['vocals', 'instrumental']) fs.writeFileSync(path.join(dir, id, `${s}.ogg`), 'x');
    fs.writeFileSync(path.join(dir, id, 'meta.json'), JSON.stringify({ key: { tonic: 9, mode: 'minor', confidence: 0.65 } }));
    const found = { lyricsId: 7, shift: 0, agree: 1, lines: [[[1, 2]]] };
    fs.writeFileSync(path.join(dir, id, 'palavras.json'), JSON.stringify(found));
    const songs = [{ videoId: id, lyrics: { id: 7, synced: [{ t: 1, text: 'oi' }] } }];
    const make = (onWords) => new StemsService({ root, dir, onWords, log: { log() {}, warn() {} } });

    const semModelo = make(() => assert.fail('não devia ter resultado'));
    semModelo.sync([id], songs);
    assert.equal(semModelo.wordsModel, 'loading');
    assert.equal(semModelo.running, null); // livre para separar outras
    while (semModelo.wordsModel === 'loading') await new Promise((r) => setTimeout(r, 5));
    assert.equal(semModelo.wordsModel, 'error');

    fs.mkdirSync(path.join(root, '.separador', 'models', 'mms_fa'), { recursive: true });
    fs.writeFileSync(path.join(root, '.separador', 'models', 'mms_fa', 'model.pt'), 'x');
    const got = [];
    const svc = make((...a) => got.push(a));
    const settle = () => new Promise((r) => setTimeout(r, 20));
    svc.sync([id], songs);
    await settle();
    svc.sync([id], []);    // o resultado foi aplicado
    svc.sync([id], songs); // a mesma música entrou de novo na fila
    await settle();
    assert.deepEqual(got, [[id, 7, found], [id, 7, found]]);
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
});

/** Serviço com as ferramentas trocadas por funções: `separate(args)` faz o papel de separar.py. */
async function fakeService({ device = 'mps coro', models = [], separate = () => {}, options }, use) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-stems-'));
  const fake = path.join(root, 'fake');
  fs.writeFileSync(fake, '');
  const env = { KARAOKE_YTDLP: fake, KARAOKE_FFMPEG: fake, KARAOKE_PYTHON: fake };
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  const modelsDir = path.join(root, '.separador', 'models');
  fs.mkdirSync(modelsDir, { recursive: true });
  for (const m of models) fs.writeFileSync(path.join(modelsDir, m), 'x');
  const calls = [];
  class Fake extends StemsService {
    async _run(_cmd, args) {
      await new Promise((r) => setImmediate(r));
      if (args.includes('--dispositivo')) return `DISPOSITIVO ${device}`;
      if (args.includes('--baixar')) { calls.push(['baixar', args.at(-1)]); fs.writeFileSync(path.join(modelsDir, args.at(-1)), 'x'); return ''; }
      if (args.includes('--no-playlist')) { fs.writeFileSync(args[args.indexOf('-o') + 1].replace('%(ext)s', 'wav'), 'x'); return ''; }
      if (!args[1].endsWith('separar.py')) return '{}';
      calls.push(['separar', args[5], args[6] ?? null]);
      separate(args[5]);
      for (const s of ['vocals', 'instrumental']) fs.writeFileSync(path.join(args[3], `${s}.ogg`), 'x');
      return 'OK mps 30.4';
    }
  }
  const make = (model = options?.model) => new Fake({ model, root, dir: path.join(root, 'stems'), log: { log() {}, warn() {} } });
  try {
    await use({ svc: make(), make, calls });
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
}
const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ok(), 'demorou demais'); };
const FAST = 'UVR-MDX-NET-Voc_FT.onnx';
const DETAILED = 'vocals_mel_band_roformer.ckpt';
const CHOIR = 'mel_band_roformer_karaoke_gabox.ckpt';
const A = 'aaaaaaaaaaa';

test('trocar para o modelo com coro prepara de novo o que foi feito sem ele, e o tempo fica guardado (spec 023)', () => fakeService({ models: [FAST, CHOIR] }, async ({ svc, make, calls }) => {
  svc.sync([A]);
  await until(() => svc.isReady(A) && !svc.running);
  const again = make('choir'); // reabriu o Kajiokê com outro modelo
  again.sync([A]);
  await until(() => again.isReady(A) && !again.running);
  assert.deepEqual(calls, [['separar', FAST, null], ['separar', CHOIR, '1']]);
  assert.equal(again.publicState().seconds, 30);
  const third = make('choir');
  third.sync([A]);
  await until(() => third.device);
  assert.ok(third.isReady(A));
}));

test('se o preparo com coro falhar, a banda feita antes continua valendo (spec 023)', () => {
  let broken = false;
  return fakeService({ models: [FAST, CHOIR], separate: () => { if (broken) throw new Error('falhou'); } }, async ({ svc, make }) => {
    svc.sync([A]);
    await until(() => svc.isReady(A) && !svc.running);
    broken = true;
    const again = make('choir');
    again.sync([A]);
    await until(() => again.isReady(A));
    assert.equal(fs.existsSync(again.filePath(A, 'instrumental')), true);
  });
});

test('quem já tinha o modelo anterior continua com ele enquanto o Rápido baixa (spec 023)', () => fakeService({ models: [DETAILED] }, async ({ svc, calls }) => {
  svc.sync([A]);
  await until(() => svc.isReady(A) && !svc.running && !svc.downloads[FAST]);
  assert.deepEqual([...calls].sort(), [['baixar', FAST], ['separar', DETAILED, null]]);
  svc.sync(['bbbbbbbbbbb']);
  await until(() => svc.isReady('bbbbbbbbbbb'));
  assert.deepEqual(calls.at(-1), ['separar', FAST, null]);
}));

test('modelo escolhido falhou: tenta o padrão; se todos falham, toca a original (spec 023)', () => {
  const broken = new Set([DETAILED]);
  return fakeService({ models: [DETAILED, FAST], options: { model: 'detailed' }, separate: (m) => { if (broken.has(m)) throw new Error('falhou'); } }, async ({ svc, calls }) => {
    svc.sync([A]);
    await until(() => svc.isReady(A));
    assert.deepEqual(calls.map((c) => c[1]), [DETAILED, FAST]);
    broken.add(FAST);
    svc.sync(['bbbbbbbbbbb']);
    await until(() => svc.statuses.bbbbbbbbbbb?.status === 'error');
  });
});

test('biblioteca que não serve para o coro: usa o padrão do computador (spec 023)', () => fakeService({ device: 'mps', options: { model: 'choir' } }, async ({ svc, calls }) => {
  svc.sync([A]);
  await until(() => svc.isReady(A));
  assert.deepEqual(calls, [['separar', FAST, null]]);
}));

test('trocar o modelo com a festa andando: baixa, vale para as próximas e mostra no admin (spec 024)', () => fakeService({ models: [FAST] }, async ({ svc, calls }) => {
  svc.sync([A]);
  await until(() => svc.isReady(A) && !svc.running);
  svc.setModel('choir');
  assert.equal(svc.isReady(A), true); // a que já está na fila não perde a banda
  assert.deepEqual(svc.adminState().models.map((m) => [m.id, m.here, m.download?.status]), [['fast', true, undefined], ['detailed', false, undefined], ['choir', false, 'loading']]);
  assert.deepEqual([svc.adminState().chosen, svc.adminState().using], ['choir', 'fast']);
  await until(() => !svc.downloads[CHOIR]);
  svc.sync([]);
  svc.sync([A]); // pedida de novo
  await until(() => svc.isReady(A) && !svc.running);
  assert.deepEqual(calls, [['separar', FAST, null], ['baixar', CHOIR], ['separar', CHOIR, '1']]);
}));

test('apagar as preparadas deixa as da fila (spec 024)', () => fakeService({ models: [FAST] }, async ({ svc }) => {
  const B = 'bbbbbbbbbbb';
  svc.sync([A, B]);
  await until(() => svc.isReady(A) && svc.isReady(B) && !svc.running);
  svc.sync([B]);
  assert.ok(svc.usedBytes() > 0);
  svc.clear();
  assert.deepEqual([svc.isReady(A), svc.isReady(B)], [false, true]);
}));
