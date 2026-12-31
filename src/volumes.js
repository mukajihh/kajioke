// Volumes que alguém mudou em cada música (spec 024, RF-012): continuam depois de reiniciar e de uma festa nova.
import { readJson, writeJson } from './json-file.js';
import { keepRecent, normalizeOwnMix } from './stems-plan.js';

const SAVE_DELAY = 500; // arrastar o volume manda vários valores seguidos

export class Volumes {
  /** @param {{file?: string}} [o] sem `file`, fica só na memória */
  constructor({ file } = {}) {
    this.file = file;
    this.songs = {}; // videoId -> { vocals?, band?, original?, at }
    for (const [id, own] of Object.entries((file && readJson(file)) || {})) {
      const mix = normalizeOwnMix(own);
      if (Object.keys(mix).length) this.songs[id] = { ...mix, at: Number(own.at) || 0 };
    }
  }

  get(videoId) { return this.songs[videoId] || null; }

  /** @param {object} change só os volumes que mudaram, de 0 a 1 */
  set(videoId, change, now = Date.now()) {
    this.songs = keepRecent({ ...this.songs, [videoId]: { ...this.songs[videoId], ...normalizeOwnMix(change), at: now } });
    if (!this.file) return;
    this.timer ||= setTimeout(() => this.saveNow(), SAVE_DELAY);
    this.timer.unref?.();
  }

  saveNow() {
    if (!this.file || !this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    writeJson(this.file, this.songs);
  }
}
