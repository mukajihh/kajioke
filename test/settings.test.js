import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Settings, applySettings, defaultSettings, normalizeSettings } from '../src/settings.js';
import { Volumes } from '../src/volumes.js';
import { keepRecent, songMix } from '../src/stems-plan.js';

test('valores iniciais mantêm as regras de sempre (RF-005)', () => {
  const d = defaultSettings();
  assert.deepEqual([d.limit, d.rotate, d.skip, d.order, d.adjust, d.countdown, d.panel], [null, false, 'all', 'all', 'all', 5, 'hidden']);
  assert.deepEqual(d.mix, { vocals: 0, band: 1, original: 1 });
});

test('valor estranho no disco vira o inicial; no admin, é recusado', () => {
  assert.deepEqual(normalizeSettings({ limit: -1, skip: 'x', countdown: 10, lixo: 1 }), { ...defaultSettings(), countdown: 10 });
  assert.equal(normalizeSettings({ limit: 0 }).limit, 0);
  assert.equal(applySettings(defaultSettings(), { limit: 0 }).limit, 0);
  assert.equal(applySettings({ ...defaultSettings(), limit: 3 }, { limit: null }).limit, null);
  assert.deepEqual(applySettings(defaultSettings(), { mix: { vocals: 0.2 } }).mix, { vocals: 0.2, band: 1, original: 1 });
  for (const bad of [{ limit: 1.5 }, { limit: '2' }, { rotate: 1 }, { model: 'x' }, { nada: 1 }, { constructor: 1 }, { mix: 3 }]) assert.throws(() => applySettings(defaultSettings(), bad));
});

test('configurações sobrevivem a reinício, e a variável de ambiente trava a opção', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'data', 'config.json');
  const s = new Settings({ file });
  assert.equal(s.isNew, true);
  s.set({ limit: 2, maxGb: 8 });
  assert.equal(new Settings({ file }).all.limit, 2);
  const locked = new Settings({ file, env: { KARAOKE_STEMS_MAX_GB: '3' } });
  assert.equal(locked.all.maxGb, 3);
  assert.throws(() => locked.set({ maxGb: 9 }), /KARAOKE_STEMS_MAX_GB/);
  locked.set({ limit: 1 });
  assert.equal(new Settings({ file }).all.maxGb, 8); // sem a variável, volta o que a pessoa escolheu
  fs.rmSync(dir, { recursive: true });
});

test('volumes por música: só o que mudou, gravado e com limite', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'volumes.json');
  const vol = new Volumes({ file });
  vol.set('aaaaaaaaaaa', { vocals: 0.3, guide: true });
  vol.saveNow();
  const own = new Volumes({ file }).get('aaaaaaaaaaa');
  assert.equal(own.vocals, 0.3);
  assert.deepEqual(songMix({ vocals: 0, band: 0.6, original: 1 }, own), { vocals: 0.3, band: 0.6, original: 1 });
  assert.deepEqual(Object.keys(keepRecent({ a: { at: 1 }, b: { at: 3 }, c: { at: 2 } }, 2)), ['b', 'c']);
  fs.rmSync(dir, { recursive: true });
});
