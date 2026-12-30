// Converte letras japonesas e coreanas sem travar o servidor (spec 021).
import { Worker } from 'node:worker_threads';
import { needsRomaji, romanizeLyrics } from './romaji.js';

const IDLE = 30000;    // ms sem trabalho até devolver a memória do dicionário
const TIMEOUT = 20000; // ms: depois disso a música segue com a letra em japonês

let worker = null;
let idle = null;
let lastId = 0;
const waiting = new Map(); // id → { resolve, reject }

function start() {
  const w = new Worker(new URL('./romaji-worker.js', import.meta.url), { execArgv: [] });
  const fail = (err) => {
    if (worker !== w) return;
    worker = null;
    for (const job of waiting.values()) job.reject(err);
    waiting.clear();
  };
  w.on('message', ({ id, lyrics, error }) => {
    const job = waiting.get(id);
    waiting.delete(id);
    if (error) job?.reject(new Error(error)); else job?.resolve(lyrics);
  });
  w.on('error', fail);
  w.on('exit', () => fail(new Error('a conversão parou')));
  w.unref();
  return w;
}

function convert(lyrics) {
  clearTimeout(idle);
  worker ||= start();
  const id = ++lastId;
  let timer;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    timer = setTimeout(() => { waiting.delete(id); reject(new Error('demorou demais')); }, TIMEOUT);
    worker.postMessage({ id, lyrics });
  }).finally(() => {
    clearTimeout(timer);
    if (waiting.size) return;
    clearTimeout(idle);
    idle = setTimeout(() => { const w = worker; worker = null; w?.terminate(); }, IDLE);
    idle.unref();
  });
}

/** A letra em alfabeto ocidental, se for japonesa ou coreana. Se a conversão falhar, a mesma letra, como veio. */
export async function romanize(lyrics) {
  const script = needsRomaji(lyrics);
  if (!script) return lyrics;
  if (script === 'ko') return romanizeLyrics(lyrics, null); // o hangul diz o som: não precisa do dicionário
  try { return await convert(lyrics); } catch (err) {
    console.warn(`Romaji: não consegui converter "${lyrics.track}": ${err.message}`);
    return lyrics;
  }
}
