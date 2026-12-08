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
    fs.mkdirSync(path.join(dir, 'incompleto1'), { recursive: true });
    const svc = new StemsService({ root, dir });
    assert.equal(svc.enabled, true);
    assert.equal(svc.isReady('dQw4w9WgXcQ'), true);
    assert.equal(svc.isReady('incompleto1'), false);
    svc.sync(['dQw4w9WgXcQ']); // pronto: nada a processar
    assert.equal(svc.running, null);
    assert.deepEqual(svc.publicState().items, { dQw4w9WgXcQ: { status: 'ready' } });
  } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    fs.rmSync(root, { recursive: true, force: true });
  }
});
