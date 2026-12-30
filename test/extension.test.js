import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { browserOf, EXTENSION_ID } from '../src/browser.js';
import { copyExtension, extensionDir, openCommands, refreshExtension } from '../src/extension.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('a extensão só vale para o player da TV e não pede permissões', () => {
  const m = JSON.parse(read('extensao/manifest.json'));
  assert.equal(m.permissions, undefined);
  assert.equal(m.host_permissions, undefined);
  const [c] = m.content_scripts;
  assert.equal(c.js, undefined);
  for (const f of c.css) assert.ok(fs.existsSync(new URL(`../extensao/${f}`, import.meta.url)), f);
  assert.ok(c.matches.every((u) => /^https:\/\/www\.youtube(-nocookie)?\.com\/embed\/\*$/.test(u)));
  assert.deepEqual(c.include_globs, ['*kajioke=1*']);
  // A TV marca o player com o parâmetro que a extensão procura.
  assert.match(read('public/tv.js'), /playerVars: \{[^}]*\bkajioke: 1\b/);
});

test('a extensão não mexe em anúncios', () => {
  const css = read('extensao/cards.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(css.trim(), '.ytp-ce-element, .ytmCreatorEndscreenElement { display: none !important; }');
});

test('no Safari, que vale para todo o YouTube, a legenda não muda', () => {
  assert.doesNotMatch(read('extensao/safari.css'), /caption/);
});

test('o Safari esconde os mesmos elementos', () => {
  const rule = (f) => read(f).match(/^\.ytp-ce-element.*$/m)[0];
  assert.equal(rule('extensao/safari.css'), rule('extensao/cards.css'));
});

test('o identificador usado na detecção é o do manifesto', () => {
  const { key, web_accessible_resources: [r] } = JSON.parse(read('extensao/manifest.json'));
  const hex = crypto.createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex').slice(0, 32);
  assert.equal(EXTENSION_ID, [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join(''));
  assert.deepEqual(r.resources, ['icone.png']);
  // Só páginas do próprio computador ou da rede local percebem a extensão.
  assert.ok(r.matches.every((m) => /^http:\/\/(localhost|127\.0\.0\.1|\*\.local)\/\*$/.test(m)));
});

test('reconhece o navegador e o endereço das extensões', () => {
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
  const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15';
  assert.equal(browserOf(win).extensionsUrl, 'chrome://extensions');
  assert.equal(browserOf(`${win} Edg/143.0.0.0`).extensionsUrl, 'edge://extensions');
  assert.equal(browserOf(`${win} OPR/120.0.0.0`).id, 'opera');
  assert.equal(browserOf(win, { brave: true }).extensionsUrl, 'brave://extensions');
  assert.equal(browserOf(safari).id, 'safari');
  assert.equal(browserOf('Mozilla/5.0 (Windows NT 10.0; rv:145.0) Gecko/20100101 Firefox/145.0'), null);
  assert.equal(browserOf('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'), null);
});

test('abre a pasta em cada sistema e, no macOS, a página de extensões do navegador certo', () => {
  const dir = '/dados/extensao';
  assert.deepEqual(openCommands('win32', dir, 'edge'), [['explorer', ['/select,/dados/extensao']]]);
  assert.equal(openCommands('linux', dir, 'chrome').length, 1);
  assert.deepEqual(openCommands('darwin', dir, 'edge')[0], ['open', ['-a', 'Microsoft Edge', 'chrome://extensions']]);
  assert.deepEqual(openCommands('darwin', dir, 'safari').flat(2).at(-1), path.join(dir, 'safari.css'));
  // Navegador desconhecido não vira comando.
  assert.deepEqual(openCommands('darwin', dir, 'constructor'), [['open', ['-R', dir]]]);
});

test('atualiza a cópia só de quem já instalou', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kajioke-ext-'));
  const src = fileURLToPath(new URL('../extensao', import.meta.url));
  try {
    assert.equal(refreshExtension(src, home), false);
    assert.equal(fs.existsSync(extensionDir(home)), false);
    copyExtension(src, home);
    fs.writeFileSync(path.join(extensionDir(home), 'cards.css'), 'antigo');
    assert.equal(refreshExtension(src, home), true);
    assert.equal(fs.readFileSync(path.join(extensionDir(home), 'cards.css'), 'utf8'), read('extensao/cards.css'));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
