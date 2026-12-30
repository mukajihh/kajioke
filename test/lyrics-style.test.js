import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyStyleChange, normalizeStyle, DEFAULT_STYLE } from '../src/lyrics-style.js';

test('normalizeStyle preenche padrões e corrige valores inválidos', () => {
  assert.deepEqual(normalizeStyle(undefined), { ...DEFAULT_STYLE });
  assert.deepEqual(normalizeStyle({ size: 9, shadow: 'x', position: 'top' }), { size: 1.8, shadow: false, position: 'bottom', byWord: true, romaji: true });
});

test('fonte muda em passos e respeita os limites', () => {
  let s = { ...DEFAULT_STYLE };
  s = applyStyleChange(s, { size: 0.1 });
  s = applyStyleChange(s, { size: 0.1 });
  assert.equal(s.size, 1.2);
  for (let i = 0; i < 20; i++) s = applyStyleChange(s, { size: -0.1 });
  assert.equal(s.size, 0.6);
  assert.equal(applyStyleChange(s, { size: 99 }).size, 1.1); // delta limitado a 0,5
  assert.equal(applyStyleChange(s, { size: 'abc' }).size, 0.6);
});

test('sombra e posição alternam ou recebem valor explícito', () => {
  let s = applyStyleChange(DEFAULT_STYLE, { shadow: 'toggle', position: 'toggle' });
  assert.deepEqual(s, { size: 1, shadow: true, position: 'center', byWord: true, romaji: true });
  s = applyStyleChange(s, { position: 'toggle' });
  assert.equal(s.position, 'bottom');
  assert.equal(applyStyleChange(s, { position: 'center', shadow: false }).position, 'center');
  assert.equal(applyStyleChange(s, { position: 'lado' }).position, 'bottom');
});

test('letra acompanhada: ligada por padrão, alterna ou recebe valor explícito', () => {
  assert.equal(normalizeStyle({ size: 1, shadow: true, position: 'center' }).byWord, true); // estilo salvo antes da opção
  assert.equal(normalizeStyle({ byWord: false }).byWord, false);
  assert.equal(normalizeStyle({ byWord: 'não' }).byWord, true);
  const off = applyStyleChange(DEFAULT_STYLE, { byWord: 'toggle' });
  assert.equal(off.byWord, false);
  assert.equal(applyStyleChange(off, { size: 0.1 }).byWord, false);
  assert.equal(applyStyleChange(off, { byWord: 'toggle' }).byWord, true);
  assert.equal(applyStyleChange(off, { byWord: false }).byWord, false);
  assert.equal(applyStyleChange(off, { byWord: 'lixo' }).byWord, false);
});
