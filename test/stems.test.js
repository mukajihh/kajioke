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
