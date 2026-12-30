// Estado da festa: fila, player e histórico. Lógica pura + persistência opcional em JSON.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { nextPanelMode, PANEL_MODES } from './queue-eta.js';
import { DEFAULT_STYLE, normalizeStyle, applyStyleChange } from './lyrics-style.js';
import { DEFAULT_MIX, applyMixChange, normalizeOwnMix, songMix } from './stems-plan.js';
import { normalizeTone, applyToneChange } from './tone.js';
import { applyVoice } from './word-timing.js';
import { hasBurnedLyrics } from './burned-lyrics.js';
import { cleanTracks } from './captions.js';
import { livePosition, seekTarget } from './playback.js';
import { isAway, nextIndex, pruneAway, setAway } from './away.js';
import { limitReason, placeFor } from './turns.js';
import { Settings } from './settings.js';
import { Volumes } from './volumes.js';

const HISTORY_MAX = 50;
const OFFSET_LIMIT = 10;

export function emptyState() {
  return {
    queue: [],
    player: { current: null, status: 'idle', position: 0, duration: 0, lyricsOffset: 0, showLyrics: true, queuePanel: 'hidden', lyricsStyle: { ...DEFAULT_STYLE }, mix: { ...DEFAULT_MIX } },
    history: [],
    away: [], // quem a fila deve pular (spec 022)
  };
}

export function cleanSinger(name) {
  const s = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
  return s || 'Alguém';
}

export class Store {
  /** @param {{file?: string, settings?: Settings, volumes?: Volumes, onChange?: (state) => void, saveDelay?: number}} opts */
  constructor({ file, settings = new Settings(), volumes = new Volumes(), onChange, saveDelay = 500 } = {}) {
    this.file = file;
    this.settings = settings;
    this.volumes = volumes;
    this.onChange = onChange || (() => {});
    this.saveDelay = saveDelay;
    this.state = emptyState();
    this._timer = null;
    this._clock = { at: 0, moving: false }; // último aviso de tempo da TV (spec 011)
    if (file) this.load();
    this.state.player.queuePanel = settings.all.panel; // a escolha da fila na TV é lembrada (spec 024, RF-011)
    this._mix();
  }

  /** Vídeo de karaokê já traz a letra: a nossa começa escondida, só nessa música (spec 019). O admin pode desligar isso. */
  _karaokeLyrics(video) {
    return this.settings.all.hideKaraoke && hasBurnedLyrics(video) ? { showLyrics: false } : {};
  }

  /** Volumes da música atual: o inicial do admin com o que alguém mudou nela (spec 024). */
  _mix() {
    const p = this.state.player;
    p.mix = songMix(this.settings.all.mix, p.current && this.volumes.get(p.current.video.videoId));
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const base = emptyState();
      this.state = {
        queue: Array.isArray(raw.queue) ? raw.queue : [],
        history: Array.isArray(raw.history) ? raw.history.slice(0, HISTORY_MAX) : [],
        player: { ...base.player, ...(raw.player || {}) },
        away: [],
      };
      // Depois de reiniciar, a música atual volta para o início da fila em pausa.
      const cur = this.state.player.current;
      if (cur) this.state.queue.unshift(cur);
      const { showLyrics, lyricsStyle, mix } = this.state.player;
      this.state.player = {
        ...base.player, showLyrics,
        lyricsStyle: normalizeStyle(lyricsStyle),
      };
      // Até a spec 024, um volume só valia para todas as músicas: ele vira o inicial.
      if (this.settings.isNew && mix) this.settings.set({ mix });
      // Fila gravada antes da spec 019.
      this.state.queue = this.state.queue.map((i) => ({ ...this._karaokeLyrics(i.video), ...i }));
      // Quem já não tinha música provavelmente era de outra festa.
      this.state.away = pruneAway(raw.away, this.state.queue);
      // Letras que estavam sendo buscadas precisam ser buscadas de novo.
      for (const item of this.state.queue) if (item.lyricsStatus === 'pending') item.lyricsStatus = 'retry';
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn(`Não consegui ler ${this.file}: ${err.message}`);
    }
  }

  _changed() {
    this.onChange(this.state);
    if (!this.file) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.saveNow(), this.saveDelay);
  }

  saveNow() {
    if (!this.file) return;
    clearTimeout(this._timer);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state));
    fs.renameSync(tmp, this.file);
  }

  findItem(id) {
    if (this.state.player.current?.id === id) return this.state.player.current;
    return this.state.queue.find((i) => i.id === id) || null;
  }

  /** @param {{separate?: boolean}} [opts] separate: tocar com voz e banda separadas (spec 007) */
  add(video, singer, { separate = false } = {}) {
    if (!video || !/^[\w-]{11}$/.test(video.videoId || '')) throw new Error('Vídeo inválido');
    this._checkLimit(singer);
    const item = {
      id: randomUUID(),
      video: {
        videoId: video.videoId,
        title: String(video.title || '').slice(0, 200),
        channel: String(video.channel || '').slice(0, 100),
        duration: Number(video.duration) || 0,
        durationText: String(video.durationText || ''),
        thumbnail: `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`,
      },
      singer: cleanSinger(singer),
      addedAt: Date.now(),
      lyricsStatus: 'pending',
      lyrics: null,
      separate: Boolean(separate),
      tone: 0,
      ...this._karaokeLyrics(video),
    };
    return this._enqueue(item);
  }

  /** Coloca na fila, no lugar que o revezamento manda (spec 024). */
  _enqueue(item) {
    this.state.queue.splice(placeFor(this.state, item.singer, this.settings.all.rotate), 0, item);
    this.advanceIfIdle(false);
    this._changed();
    return item;
  }

  _checkLimit(singer) {
    const reason = limitReason(this.state, cleanSinger(singer), this.settings.all.limit);
    if (reason) throw new Error(reason);
  }

  /** Volta uma música do histórico para o fim da fila (spec 006). */
  readd(historyId, singer, { separate } = {}) {
    const old = this.state.history.find((h) => h.id === historyId);
    if (!old) throw new Error('Essa música não está mais no histórico');
    this._checkLimit(singer || old.singer);
    const item = {
      id: randomUUID(),
      video: { ...old.video },
      singer: cleanSinger(singer || old.singer),
      addedAt: Date.now(),
      lyricsStatus: old.lyrics || old.lyricsSource === 'none' ? old.lyricsStatus : 'pending',
      lyrics: old.lyrics || null,
      ...(old.lyricsSource && { lyricsSource: old.lyricsSource }),
      ...(old.captionLang && { captionLang: old.captionLang }),
      ...(old.captions && { captions: old.captions }),
      separate: Boolean(separate ?? old.separate),
      tone: normalizeTone(old.tone),
      ...this._karaokeLyrics(old.video),
      ...(old.artist && { artist: old.artist }),
    };
    return this._enqueue(item);
  }

  remove(id) {
    const before = this.state.queue.length;
    this.state.queue = this.state.queue.filter((i) => i.id !== id);
    if (this.state.queue.length !== before) this._changed();
  }

  /** Marca uma pessoa como ausente ou de volta (spec 022). A música atual não para. */
  setAway(singer, on) {
    const name = cleanSinger(singer);
    if (isAway(this.state, name) === Boolean(on)) return;
    this.state.away = setAway(this.state.away, name, on);
    if (!on) this.advanceIfIdle(false); // a TV podia estar esperando alguém voltar
    this._changed();
  }

  /** Tira da fila a próxima música, sem mexer nas de quem está ausente. */
  _takeNext() {
    const at = nextIndex(this.state);
    return at < 0 ? null : this.state.queue.splice(at, 1)[0];
  }

  move(id, to) {
    const q = this.state.queue;
    const from = q.findIndex((i) => i.id === id);
    if (from < 0) return;
    const dest = Math.max(0, Math.min(q.length - 1, Math.trunc(Number(to) || 0)));
    if (dest === from) return;
    const [item] = q.splice(from, 1);
    q.splice(dest, 0, item);
    this._changed();
  }

  /** Passa para o próximo item. Retorna o novo item atual (ou null). */
  next() {
    const p = this.state.player;
    if (p.current) {
      this.state.history.unshift({ ...p.current, playedAt: Date.now() });
      this.state.history.length = Math.min(this.state.history.length, HISTORY_MAX);
    }
    p.current = this._takeNext();
    p.status = p.current ? 'playing' : 'idle';
    p.position = 0;
    p.duration = 0;
    p.lyricsOffset = 0;
    this._mix();
    this._changed();
    return p.current;
  }

  /** Começa a tocar se não houver nada tocando e alguém puder cantar. */
  advanceIfIdle(notify = true) {
    if (this.state.player.current || nextIndex(this.state) < 0) return false;
    const p = this.state.player;
    p.current = this._takeNext();
    p.status = 'playing';
    p.position = 0;
    p.duration = 0;
    p.lyricsOffset = 0;
    this._mix();
    if (notify) this._changed();
    return true;
  }

  /** Fim ou erro do vídeo: só avança se o id bate com o atual (evita pulo duplo). */
  finish(itemId) {
    if (!itemId || this.state.player.current?.id !== itemId) return false;
    this.next();
    return true;
  }

  setStatus(status) {
    const p = this.state.player;
    if (!p.current || !['playing', 'paused'].includes(status) || p.status === status) return;
    p.status = status;
    this._changed();
  }

  /** Progresso informado pela TV; não grava em disco nem dispara broadcast. */
  progress(itemId, position, { duration, moving = false } = {}) {
    const p = this.state.player;
    if (!itemId || p.current?.id !== itemId || !Number.isFinite(position)) return false;
    p.position = position;
    if (Number.isFinite(duration) && duration > 0) p.duration = duration;
    this._clock = { at: Date.now(), moving };
    return true;
  }

  /** Muda o ponto da música atual (spec 011): { to } absoluto ou { delta }. Devolve o ponto novo. */
  seek(itemId, change) {
    const p = this.state.player;
    if (!p.current || p.current.id !== itemId) throw new Error('A música já mudou');
    if (!p.duration) throw new Error('A música ainda não começou na TV');
    const target = seekTarget(livePosition({ position: p.position, ...this._clock }), p.duration, change);
    if (target == null) throw new Error('Ponto da música inválido');
    // Parado até o próximo aviso da TV: assim toques seguidos somam exatamente.
    p.position = target;
    this._clock = { at: Date.now(), moving: false };
    return target;
  }

  /** Volta ao começo da música atual e toca. */
  restart() {
    this.state.player.position = 0;
    this._clock = { at: Date.now(), moving: false };
    this.setStatus('playing');
  }

  /** A TV principal saiu: ninguém mais sabe o ponto da música até outra TV avisar (spec 011). */
  tvGone() {
    this.state.player.duration = 0;
    this._clock = { at: 0, moving: false };
  }

  shiftLyrics(delta) {
    const p = this.state.player;
    const v = Math.round((p.lyricsOffset + Number(delta || 0)) * 10) / 10;
    p.lyricsOffset = Math.max(-OFFSET_LIMIT, Math.min(OFFSET_LIMIT, v));
    this._changed();
  }

  /** Num karaokê, vale só para aquela música; nas outras, para todas (spec 019). */
  toggleLyrics() {
    const p = this.state.player;
    const target = typeof p.current?.showLyrics === 'boolean' ? p.current : p;
    target.showLyrics = !target.showLyrics;
    this._changed();
  }

  /** Artista confirmado, quando o título não deixa claro (spec 019). */
  setArtist(itemId, artist) {
    const item = this.findItem(itemId);
    if (!item || !artist || item.artist === artist) return;
    item.artist = artist;
    this._changed();
  }

  /** Alguém escolheu uma letra à mão num karaokê: mostra (spec 019). */
  revealLyrics(itemId) {
    const item = this.findItem(itemId);
    if (item?.showLyrics !== false) return;
    item.showLyrics = true;
    this._changed();
  }

  updateLyricsStyle(change) {
    this.state.player.lyricsStyle = applyStyleChange(this.state.player.lyricsStyle, change);
    this._changed();
    return this.state.player.lyricsStyle;
  }

  /** Troca entre áudio original e voz e banda separadas de um item da fila ou do atual (spec 007). */
  setSeparate(itemId, separate) {
    const item = this.findItem(itemId);
    if (!item) throw new Error('Essa música não está mais na fila');
    if (item.separate !== Boolean(separate)) { item.separate = Boolean(separate); this._changed(); }
    return item;
  }

  /** Muda o tom de um item da fila ou do atual (spec 009). Só vale com voz e banda separadas. */
  setTone(itemId, change) {
    const item = this.findItem(itemId);
    if (!item) throw new Error('Essa música não está mais na fila');
    if (!item.separate) throw new Error('O tom só muda em músicas com voz e banda separadas');
    const tone = applyToneChange(item.tone, change);
    if (tone !== item.tone) { item.tone = tone; this._changed(); }
    return tone;
  }

  /** Volumes de voz e banda (spec 007) e da música original (spec 014). Ficam guardados na música atual (spec 024). */
  setMix(change = {}) {
    const p = this.state.player;
    if (!p.current) throw new Error('Nenhuma música está tocando');
    const mix = applyMixChange(p.mix, change);
    const own = change.guide ? { vocals: mix.vocals } : normalizeOwnMix(change);
    if (Object.keys(own).length) this.volumes.set(p.current.video.videoId, own);
    this._mix();
    this._changed();
    return p.mix;
  }

  /** Mudança no admin (spec 024): vale na hora para a TV e para a fila. */
  setSettings(change) {
    const before = this.settings.all;
    const now = this.settings.set(change);
    this.state.player.queuePanel = now.panel;
    this._mix();
    if (now.hideKaraoke !== before.hideKaraoke) {
      for (const item of [this.state.player.current, ...this.state.queue]) {
        if (!item || !hasBurnedLyrics(item.video)) continue;
        delete item.showLyrics;
        Object.assign(item, this._karaokeLyrics(item.video));
      }
    }
    this._changed();
    return now;
  }

  /** Mostrar a letra na TV, para todas as músicas (spec 024). */
  showLyrics(on) {
    this.state.player.showLyrics = Boolean(on);
    this._changed();
  }

  /** Festa nova (spec 024): sem fila, sem histórico e sem nada tocando. As configurações e os volumes ficam. */
  newParty() {
    const { player } = this.state;
    Object.assign(this.state, { queue: [], history: [], away: [] });
    Object.assign(player, { current: null, status: 'idle', position: 0, duration: 0, lyricsOffset: 0 });
    this._mix();
    this._changed();
  }

  /** Escolhe direto quando a fila aparece na TV (spec 012). */
  setPanel(mode) {
    if (!PANEL_MODES.includes(mode)) throw new Error('Opção inválida para a fila na TV');
    if (this.state.player.queuePanel !== mode) this.setSettings({ panel: mode });
    return mode;
  }

  cyclePanel() {
    return this.setPanel(nextPanelMode(this.state.player.queuePanel));
  }

  /** Tempo das palavras achado na voz (spec 015): vale para todos os itens com o mesmo vídeo e a mesma letra. */
  setVoiceTiming(videoId, lyricsId, found) {
    let changed = false;
    for (const item of [this.state.player.current, ...this.state.queue]) {
      const l = item?.lyrics;
      if (!l || l.timing || !l.synced?.length || l.id !== lyricsId || item.video.videoId !== videoId) continue;
      item.lyrics = applyVoice(l, found);
      changed = true;
    }
    if (changed) this._changed();
  }

  /** Legendas que o vídeo tem no YouTube (spec 018). Sem `captions`, ainda não se sabe. */
  setCaptions(itemId, tracks) {
    const item = this.findItem(itemId);
    if (!item) return false;
    item.captions = cleanTracks(tracks);
    this._changed();
    return true;
  }

  /** Liga ou desliga a legenda do YouTube no lugar da letra (spec 018). */
  useCaptions(itemId, { on, lang } = {}) {
    const item = this.findItem(itemId);
    if (!item) throw new Error('Essa música não está mais na fila');
    if (on && item.captions && !item.captions.length) throw new Error('Este vídeo não tem legenda no YouTube');
    item.lyricsSource = on ? 'youtube' : 'lyrics';
    if (on && item.captions?.some((t) => t.lang === lang)) item.captionLang = lang;
    if (on && item === this.state.player.current) this.state.player.showLyrics = true;
    if (on) this.revealLyrics(itemId);
    this._changed();
  }

  /** Letra escolhida por alguém; null = cantar sem letra. A escolha vale mais que a busca automática. */
  chooseLyrics(itemId, lyrics) {
    const item = this.findItem(itemId);
    if (!item) return false;
    item.lyricsSource = lyrics ? 'lyrics' : 'none';
    return this.setLyrics(itemId, lyrics);
  }

  /** Duração informada pelo YouTube ou pela TV, para vídeos que entraram por link (spec 018). */
  setVideoDuration(itemId, seconds) {
    const item = this.findItem(itemId);
    if (!item || item.video.duration || !(seconds > 0)) return false;
    item.video.duration = Math.round(seconds);
    this._changed();
    return true;
  }

  setLyrics(itemId, lyrics, status) {
    const item = this.findItem(itemId);
    if (!item) return false;
    item.lyrics = lyrics;
    item.lyricsStatus = status || (lyrics ? (lyrics.synced?.length ? 'found' : 'plain') : 'none');
    this._changed();
    return true;
  }
}
