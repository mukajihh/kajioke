import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Settings } from '../src/settings.js';
import { Volumes } from '../src/volumes.js';
import { Store, cleanSinger } from '../src/state.js';

const v = (id) => ({ videoId: id.padEnd(11, '_'), title: `Música ${id}`, channel: 'c', duration: 200 });

test('primeira música começa a tocar e as próximas vão para a fila', () => {
  const s = new Store();
  const a = s.add(v('a'), 'Ana');
  const b = s.add(v('b'), '  ');
  assert.equal(s.state.player.current.id, a.id);
  assert.equal(s.state.player.status, 'playing');
  assert.deepEqual(s.state.queue.map((i) => i.id), [b.id]);
  assert.equal(b.singer, 'Alguém');
});

test('add rejeita vídeo inválido', () => {
  assert.throws(() => new Store().add({ videoId: 'x' }, 'A'), /inválido/);
});

test('finish só avança se o id bater (evita pulo duplo)', () => {
  const s = new Store();
  const a = s.add(v('a'), 'A');
  const b = s.add(v('b'), 'B');
  assert.equal(s.finish('outro'), false);
  assert.equal(s.finish(a.id), true);
  assert.equal(s.state.player.current.id, b.id);
  assert.equal(s.finish(a.id), false);
  assert.equal(s.state.history[0].id, a.id);
  s.next();
  assert.equal(s.state.player.current, null);
  assert.equal(s.state.player.status, 'idle');
});

test('move e remove reorganizam a fila', () => {
  const s = new Store();
  s.add(v('a'), 'A');
  const [b, c, d] = ['b', 'c', 'd'].map((x) => s.add(v(x), x));
  s.move(d.id, 0);
  assert.deepEqual(s.state.queue.map((i) => i.id), [d.id, b.id, c.id]);
  s.move(d.id, 99);
  assert.deepEqual(s.state.queue.map((i) => i.id), [b.id, c.id, d.id]);
  s.remove(c.id);
  assert.deepEqual(s.state.queue.map((i) => i.id), [b.id, d.id]);
});

test('atraso da letra é limitado e zera a cada música', () => {
  const s = new Store();
  s.add(v('a'), 'A'); s.add(v('b'), 'B');
  s.shiftLyrics(0.5); s.shiftLyrics(0.5);
  assert.equal(s.state.player.lyricsOffset, 1);
  for (let i = 0; i < 40; i++) s.shiftLyrics(-0.5);
  assert.equal(s.state.player.lyricsOffset, -10);
  s.next();
  assert.equal(s.state.player.lyricsOffset, 0);
});

test('setLyrics define o status conforme o conteúdo', () => {
  const s = new Store();
  const a = s.add(v('a'), 'A');
  s.setLyrics(a.id, { synced: [{ t: 1, text: 'x' }], plain: 'x' });
  assert.equal(s.findItem(a.id).lyricsStatus, 'found');
  s.setLyrics(a.id, { synced: [], plain: 'x' });
  assert.equal(s.findItem(a.id).lyricsStatus, 'plain');
  s.setLyrics(a.id, null);
  assert.equal(s.findItem(a.id).lyricsStatus, 'none');
});

test('persistência: fila sobrevive a reinício e música atual volta ao topo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'state.json');
  const s1 = new Store({ file });
  const a = s1.add(v('a'), 'A');
  const b = s1.add(v('b'), 'B');
  s1.saveNow();
  const s2 = new Store({ file });
  assert.equal(s2.state.player.current, null);
  assert.deepEqual(s2.state.queue.map((i) => i.id), [a.id, b.id]);
  assert.equal(s2.state.queue[0].lyricsStatus, 'retry');
  fs.rmSync(dir, { recursive: true });
});

test('cleanSinger corta e normaliza', () => {
  assert.equal(cleanSinger('  Ana   Paula '), 'Ana Paula');
  assert.equal(cleanSinger('x'.repeat(50)).length, 30);
});

test('modo do painel da fila começa oculto, alterna e é lembrado (spec 024)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'state.json');
  const settings = () => new Settings({ file: path.join(dir, 'config.json') });
  const s1 = new Store({ file, settings: settings() });
  assert.equal(s1.state.player.queuePanel, 'hidden');
  assert.equal(s1.cyclePanel(), 'pinned');
  s1.saveNow();
  assert.equal(new Store({ file, settings: settings() }).state.player.queuePanel, 'pinned');
  fs.rmSync(dir, { recursive: true });
});

test('modo do painel da fila pode ser escolhido direto', () => {
  const s = new Store();
  assert.equal(s.setPanel('auto'), 'auto');
  assert.equal(s.state.player.queuePanel, 'auto');
  assert.throws(() => s.setPanel('lixo'));
  assert.equal(s.state.player.queuePanel, 'auto');
});

test('aparência da letra é alterada e sobrevive a reinício', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'state.json');
  const s1 = new Store({ file });
  assert.deepEqual(s1.state.player.lyricsStyle, { size: 1, shadow: false, position: 'bottom', byWord: true, romaji: true });
  s1.updateLyricsStyle({ size: 0.2, shadow: 'toggle', position: 'center', byWord: false });
  s1.saveNow();
  assert.deepEqual(new Store({ file }).state.player.lyricsStyle, { size: 1.2, shadow: true, position: 'center', byWord: false, romaji: true });
  fs.rmSync(dir, { recursive: true });
});

test('readd volta música do histórico para a fila com id novo e mesma letra', () => {
  const s = new Store();
  const a = s.add(v('a'), 'Ana');
  s.setLyrics(a.id, { synced: [{ t: 1, text: 'x' }], plain: 'x' });
  s.add(v('b'), 'Bia');
  s.next(); // a vai para o histórico, b toca
  const r = s.readd(a.id, 'Carlos');
  assert.notEqual(r.id, a.id);
  assert.equal(r.singer, 'Carlos');
  assert.equal(r.lyricsStatus, 'found');
  assert.equal(r.video.videoId, a.video.videoId);
  assert.equal(s.state.queue.at(-1).id, r.id);
  assert.equal(s.readd(a.id).singer, 'Ana'); // sem nome, usa o original
  assert.throws(() => s.readd('nada'), /histórico/);
});

test('readd com nada tocando começa a tocar', () => {
  const s = new Store();
  const a = s.add(v('a'), 'Ana');
  s.next();
  const r = s.readd(a.id);
  assert.equal(s.state.player.current.id, r.id);
});

test('volumes: começam no inicial do admin, e o que alguém muda fica guardado na música (spec 024)', () => {
  const settings = new Settings();
  const volumes = new Volumes();
  const s = new Store({ settings, volumes });
  assert.deepEqual(s.state.player.mix, { vocals: 0, band: 1, original: 1 });
  assert.throws(() => s.setMix({ vocals: 0.3 }), /tocando/);
  s.add(v('a'), 'Ana');
  s.add(v('b'), 'Bia');
  s.setMix({ vocals: 0.3 });
  s.setMix({ band: 2 });
  s.setMix({ band: 0.8 });
  s.setSettings({ mix: { vocals: 0.1, original: 0.5 } }); // vale na hora só no que ninguém mudou
  assert.deepEqual(s.state.player.mix, { vocals: 0.3, band: 0.8, original: 0.5 });
  s.next();
  assert.deepEqual(s.state.player.mix, { vocals: 0.1, band: 1, original: 0.5 });
  s.newParty();
  assert.deepEqual([s.state.queue.length, s.state.history.length, s.state.player.current], [0, 0, null]);
  s.add(v('a'), 'Ana');
  assert.deepEqual(s.state.player.mix, { vocals: 0.3, band: 0.8, original: 0.5 });
});

test('o volume único de antes da spec 024 vira o inicial', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'state.json');
  fs.writeFileSync(file, JSON.stringify({ queue: [], player: { mix: { vocals: 0.25, band: 1, original: 0.4 } } }));
  assert.deepEqual(new Store({ file }).state.player.mix, { vocals: 0.25, band: 1, original: 0.4 });
  fs.rmSync(dir, { recursive: true });
});

test('limite por pessoa e revezamento valem ao entrar na fila (spec 024)', () => {
  const s = new Store();
  s.add(v('a'), 'Ana'); // toca
  for (const n of ['b', 'c']) s.add(v(n), 'Ana');
  s.setSettings({ limit: 2, rotate: true });
  assert.throws(() => s.add(v('d'), 'ana'), /limite é 2/);
  s.add(v('e'), 'Bia');
  assert.deepEqual(s.state.queue.map((i) => i.singer), ['Bia', 'Ana', 'Ana']);
  s.setSettings({ limit: 0 });
  assert.throws(() => s.add(v('f'), 'Caio'), /fechada/);
});

test('letra escondida em karaokê pode ser desligada no admin (spec 024)', () => {
  const s = new Store();
  const k = s.add({ ...v('k'), title: 'Evidências karaokê' }, 'Ana');
  assert.equal(k.showLyrics, false);
  s.setSettings({ hideKaraoke: false });
  assert.equal(k.showLyrics, undefined);
  s.setSettings({ hideKaraoke: true });
  assert.equal(k.showLyrics, false);
});

test('modo de áudio por item (spec 007 RF-011): add, troca e readd mantém', () => {
  const s = new Store();
  const a = s.add(v('a'), 'Ana', { separate: true });
  const b = s.add(v('b'), 'Bia');
  assert.equal(a.separate, true);
  assert.equal(b.separate, false);
  s.setSeparate(b.id, true);
  assert.equal(s.findItem(b.id).separate, true);
  assert.throws(() => s.setSeparate('nada', true), /fila/);
  s.next(); // a vai para o histórico
  assert.equal(s.readd(a.id).separate, true);
  assert.equal(s.readd(a.id, null, { separate: false }).separate, false);
});

test('tom por música (spec 009): só separada, limita, não passa para a próxima e volta no readd', () => {
  const s = new Store();
  const a = s.add(v('a'), 'Ana', { separate: true });
  const b = s.add(v('b'), 'Bia');
  assert.equal(a.tone, 0);
  assert.equal(s.setTone(a.id, { step: 2 }), 2);
  assert.equal(s.setTone(a.id, { step: -1 }), 1);
  assert.throws(() => s.setTone(b.id, { step: 1 }), /separadas/);
  assert.throws(() => s.setTone('nada', { step: 1 }), /fila/);
  s.next(); // a vai para o histórico
  assert.equal(s.state.player.current.tone, 0);
  assert.equal(s.readd(a.id).tone, 1);
});

test('tom sobrevive a reinício e item gravado antes da spec 009 começa no original', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-'));
  const file = path.join(dir, 'state.json');
  const s1 = new Store({ file });
  const a = s1.add(v('a'), 'Ana', { separate: true });
  const b = s1.add(v('b'), 'Bia', { separate: true });
  s1.setTone(a.id, { tone: -3 });
  delete b.tone;
  s1.saveNow();
  const s2 = new Store({ file });
  assert.equal(s2.findItem(a.id).tone, -3);
  assert.equal(s2.setTone(b.id, { step: 1 }), 1);
  fs.rmSync(dir, { recursive: true });
});

test('seek muda o ponto da música atual e soma toques seguidos (spec 011)', () => {
  const s = new Store();
  const a = s.add(v('a'), 'A');
  assert.throws(() => s.seek(a.id, { to: 30 }), /ainda não começou/);
  assert.equal(s.progress(a.id, 20, { duration: 200 }), true);
  assert.equal(s.seek(a.id, { delta: 10 }), 30);
  assert.equal(s.seek(a.id, { delta: 10 }), 40);
  assert.equal(s.seek(a.id, { to: 120 }), 120);
  assert.equal(s.state.player.position, 120);
  assert.throws(() => s.seek('outro', { to: 1 }), /já mudou/);
  assert.throws(() => s.seek(a.id, {}), /inválido/);
  s.restart();
  assert.equal(s.state.player.position, 0);
});

test('a duração zera ao trocar de música e quando a TV sai (spec 011)', () => {
  const s = new Store();
  const a = s.add(v('a'), 'A');
  const b = s.add(v('b'), 'B');
  s.progress(a.id, 20, { duration: 200 });
  s.next();
  assert.equal(s.state.player.duration, 0);
  assert.equal(s.progress(a.id, 21, { duration: 200 }), false);
  s.progress(b.id, 5, { duration: 100 });
  s.tvGone();
  assert.equal(s.state.player.duration, 0);
  assert.throws(() => s.seek(b.id, { to: 3 }), /ainda não começou/);
});

test('setVoiceTiming vale para todos os itens com o mesmo vídeo e a mesma letra (spec 015)', () => {
  const s = new Store();
  const video = { videoId: 'aaaaaaaaaaa', title: 'x' };
  const [a, b, c] = ['A', 'B', 'C'].map((n) => s.add(video, n, { separate: true }));
  for (const [it, id] of [[a, 7], [b, 7], [c, 8]]) s.setLyrics(it.id, { id, synced: [{ t: 1, text: 'oi' }] });
  s.setVoiceTiming('aaaaaaaaaaa', 7, { shift: 0, agree: 1, lines: [[[1, 2]]] });
  assert.deepEqual([a, b, c].map((i) => i.lyrics.timing), ['voice', 'voice', undefined]);
});

test('legenda do YouTube e letra escolhida (spec 018)', () => {
  const s = new Store();
  const a = s.add({ videoId: 'aaaaaaaaaaa', title: 'A' }, 'Ana');
  s.setCaptions(a.id, [{ lang: 'pt', name: 'Português' }, { lang: 'en', name: 'Inglês' }]);
  s.toggleLyrics();
  s.useCaptions(a.id, { on: true, lang: 'en' });
  assert.equal(a.lyricsSource, 'youtube');
  assert.equal(a.captionLang, 'en');
  assert.equal(s.state.player.showLyrics, true, 'ligar a legenda mostra a letra na TV');
  s.useCaptions(a.id, { on: false });
  assert.equal(a.lyricsSource, 'lyrics');
  s.chooseLyrics(a.id, null);
  assert.deepEqual([a.lyricsSource, a.lyricsStatus], ['none', 'none']);
  s.setCaptions(a.id, []);
  assert.throws(() => s.useCaptions(a.id, { on: true }), /não tem legenda/);
  assert.throws(() => s.useCaptions('x', { on: true }), /não está mais/);
});

test('cantar de novo procura outra vez a letra que não foi encontrada, menos em "cantar sem letra" (spec 018)', () => {
  const s = new Store();
  const a = s.add({ videoId: 'aaaaaaaaaaa', title: 'A' }, 'Ana');
  s.setLyrics(a.id, null);
  s.next();
  assert.equal(s.readd(s.state.history[0].id).lyricsStatus, 'pending');
  s.chooseLyrics(s.state.player.current.id, null);
  s.next();
  assert.equal(s.readd(s.state.history[0].id).lyricsStatus, 'none');
});

test('duração de vídeo que entrou por link é preenchida uma vez (spec 018)', () => {
  const s = new Store();
  const a = s.add({ videoId: 'aaaaaaaaaaa', title: 'A' }, 'Ana');
  assert.equal(s.setVideoDuration(a.id, 0), false);
  assert.equal(s.setVideoDuration(a.id, 200.6), true);
  assert.equal(a.video.duration, 201);
  assert.equal(s.setVideoDuration(a.id, 300), false);
});

test('a fila pula quem está ausente, e a música espera no mesmo lugar (spec 022)', () => {
  const s = new Store();
  const [bia, ana, ze] = [s.add(v('a'), 'Bia'), s.add(v('b'), 'Ana'), s.add(v('c'), 'Zé')];
  s.setAway('ANA', true);
  s.finish(bia.id);
  assert.equal(s.state.player.current.id, ze.id);
  assert.deepEqual(s.state.queue.map((i) => i.id), [ana.id]);
  s.next(); // só sobrou quem está ausente: a TV espera
  assert.equal(s.state.player.current, null);
  assert.equal(s.state.player.status, 'idle');
  s.setAway('ana', false);
  assert.equal(s.state.player.current.id, ana.id);
  assert.deepEqual(s.state.away, []);
});

test('ficar ausente não para a música atual, e quem chega presente começa a tocar (spec 022)', () => {
  const s = new Store();
  const ana = s.add(v('a'), 'Ana');
  s.add(v('b'), 'Ana');
  s.setAway('Ana', true);
  assert.equal(s.state.player.current.id, ana.id);
  s.next();
  s.add(v('c'), 'Ana');
  assert.equal(s.state.player.current, null);
  const bia = s.add(v('d'), 'Bia');
  assert.equal(s.state.player.current.id, bia.id);
});

test('dá para ficar ausente sem música na fila, e a música colocada depois espera (spec 022)', () => {
  const s = new Store();
  s.setAway('Ana', true);
  s.setAway('ana', true);
  assert.equal(s.state.away.length, 1);
  const ana = s.add(v('a'), 'Ana');
  assert.equal(s.state.player.current, null);
  s.remove(ana.id);
  assert.equal(s.state.away.length, 1);
  s.setAway('Ana', false);
  assert.deepEqual(s.state.away, []);
});

test('quem estava ausente continua ausente depois de reiniciar (spec 022)', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kajioke-')), 'state.json');
  const s = new Store({ file });
  s.add(v('a'), 'Bia');
  s.add(v('b'), 'Ana');
  s.setAway('Ana', true);
  s.setAway('Zé', true); // sem música: não passa para a próxima festa
  s.next();
  s.saveNow();
  const again = new Store({ file });
  assert.deepEqual(again.state.away.map((a) => a.singer), ['Ana']);
  assert.equal(again.advanceIfIdle(), false);
  assert.equal(again.state.player.current, null);
});
