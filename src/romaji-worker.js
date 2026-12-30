// Thread que converte letras japonesas (spec 021). O dicionário ocupa uns 350 MB, liberados quando ela termina.
import path from 'node:path';
import { createRequire } from 'node:module';
import { parentPort } from 'node:worker_threads';
import kuromoji from 'kuromoji';
import { romanizeLyrics } from './romaji.js';

const dicPath = path.join(path.dirname(createRequire(import.meta.url).resolve('kuromoji/package.json')), 'dict');
const ready = new Promise((resolve, reject) => {
  kuromoji.builder({ dicPath }).build((err, tokenizer) => (err ? reject(err) : resolve(tokenizer)));
});

/** Palavras no formato de romaji.js. As partículas "は", "へ" e "を" valem pelo som. */
export const tokensOf = (tokenizer) => (text) => tokenizer.tokenize(text).map((t) => {
  let kana = (t.pos === '助詞' && t.pronunciation) || t.reading || t.surface_form;
  if (/.は$/.test(t.surface_form) && /ワ$/.test(t.pronunciation || '')) kana = kana.replace(/ハ$/, 'ワ'); // 本当は
  return { text: t.surface_form, kana, pos: t.pos, detail: t.pos_detail_1 };
});

parentPort?.on('message', async ({ id, lyrics }) => {
  try {
    parentPort.postMessage({ id, lyrics: romanizeLyrics(lyrics, tokensOf(await ready)) });
  } catch (err) {
    parentPort.postMessage({ id, error: err.message });
  }
});
