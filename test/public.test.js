// As telas não têm build: este teste pega ícone, fonte ou id que não existe (spec 012).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../public/', import.meta.url));
const read = (f) => fs.readFileSync(path.join(DIR, f), 'utf8');

test('todo ícone usado existe em icons.svg', () => {
  const have = new Set([...read('icons.svg').matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
  for (const f of ['index.html', 'tv.html', 'admin.html', 'phone.js', 'tv.js', 'admin.js']) {
    const used = [...read(f).matchAll(/icons\.svg#([\w-]+)|icon\('([\w-]+)'\)/g)].map((m) => m[1] || m[2]);
    for (const name of used) assert.ok(have.has(name), `${f}: ícone "${name}" não existe`);
  }
});

test('toda fonte de theme.css está no projeto', () => {
  for (const [, f] of read('theme.css').matchAll(/url\("\/([^"]+)"\)/g)) assert.ok(fs.existsSync(path.join(DIR, f)), f);
});

test('todo #id procurado pelo JavaScript existe no HTML', () => {
  for (const [js, html] of [['phone.js', 'index.html'], ['tv.js', 'tv.html'], ['extensao.js', 'extensao.html'], ['admin.js', 'admin.html']]) {
    const ids = new Set([...`${read(html)}${read(js)}`.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]));
    for (const [, id] of read(js).matchAll(/\$\(['"]#([\w-]+)/g)) assert.ok(ids.has(id), `${js}: #${id} não existe`);
  }
});

test('logo do celular não é SVG, que o modo escuro forçado recolore (spec 016)', () => {
  for (const [tag] of read('index.html').matchAll(/<img class="(?:brand|mascot)"[^>]*>/g)) assert.match(tag, /src="[^"]+\.png"/);
});

test('logo e favicon usados nas páginas existem (spec 016)', () => {
  for (const f of ['index.html', 'tv.html', 'admin.html']) {
    const html = read(f);
    for (const rel of ['icon', 'apple-touch-icon']) assert.match(html, new RegExp(`<link rel="${rel}"`), `${f}: falta ${rel}`);
    const used = [...html.matchAll(/(?:href|src)="\/([\w-]+\.(?:svg|png|ico))(?:\?v=\d+)?"/g)].map((m) => m[1]);
    assert.ok(used.includes(f === 'tv.html' ? 'logo.svg' : 'logo-celular.png'), `${f}: falta o logo`);
    for (const name of used) assert.ok(fs.existsSync(path.join(DIR, name)), `${f}: ${name} não existe`);
  }
});

test('fundo colorido do celular não usa background, que não resiste ao modo escuro forçado (spec 016)', () => {
  assert.doesNotMatch(read('phone.css') + read('admin.css'), /background:[^;}]*var\(--(?:yellow|purple|purple-dark|red|green)\)/);
});

test('truques contra o modo escuro forçado ficam fora do Safari, que some com o ícone e com o fundo (spec 016)', () => {
  const css = read('phone.css');
  const safe = css.replace(/@supports not \(-webkit-hyphens:none\) \{[\s\S]*?\n\}/g, '');
  assert.notEqual(safe, css);
  assert.doesNotMatch(safe, /filter:|--ink-png/);
  assert.match(safe, /background:var\(--fill\); \}/);
  assert.match(safe, /> \.icon \{ color:var\(--tint\); \}/);
});
