import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extensionDir, installSteps, openCommands, refreshExtension } from '../src/extension.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('a extensão só vale para o player da TV e não pede permissões', () => {
  const m = JSON.parse(read('extensao/manifest.json'));
  assert.equal(m.permissions, undefined);
  assert.equal(m.host_permissions, undefined);
  const [c] = m.content_scripts;
  assert.equal(c.js, undefined);
  assert.ok(c.matches.every((u) => /^https:\/\/www\.youtube(-nocookie)?\.com\/embed\/\*$/.test(u)));
  assert.deepEqual(c.include_globs, ['*kajioke=1*']);
  // A TV marca o player com o parâmetro que a extensão procura.
  assert.match(read('public/tv.js'), /playerVars: \{[^}]*\bkajioke: 1\b/);
});

test('a extensão não mexe em anúncios', () => {
  const css = read('extensao/cards.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(css.trim(), '.ytp-ce-element, .ytmCreatorEndscreenElement { display: none !important; }');
});

test('cópia na pasta do usuário e passos com o caminho', () => {
  const dir = extensionDir('/dados');
  assert.equal(dir, path.join('/dados', 'extensao'));
  assert.ok(installSteps(dir).some((s) => s.includes(dir)));
});

test('cada sistema abre a página de extensões e a pasta', () => {
  for (const so of ['win32', 'darwin', 'linux']) {
    const [page, folder] = openCommands(so, '/dados/extensao');
    assert.ok(page[1].includes('chrome://extensions'));
    assert.ok(folder[1].some((a) => a.includes('/dados')));
  }
});

test('atualiza a cópia só de quem já instalou', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kajioke-ext-'));
  const src = fileURLToPath(new URL('../extensao', import.meta.url));
  try {
    assert.equal(refreshExtension(src, home), false);
    assert.equal(fs.existsSync(extensionDir(home)), false);
    fs.cpSync(src, extensionDir(home), { recursive: true });
    fs.writeFileSync(path.join(extensionDir(home), 'cards.css'), 'antigo');
    assert.equal(refreshExtension(src, home), true);
    assert.equal(fs.readFileSync(path.join(extensionDir(home), 'cards.css'), 'utf8'), read('extensao/cards.css'));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
