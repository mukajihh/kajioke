import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanTracks, pickTrack, captionFor, captionLabel } from '../src/captions.js';

const t = (lang, auto = false) => ({ lang, name: lang, auto });

test('cleanTracks: a automática mostra o idioma cantado e some se houver outra igual', () => {
  const tracks = cleanTracks([t('es'), t('es', true), t('en'), t('pt-BR')]);
  assert.deepEqual(tracks.map((x) => [x.lang, x.auto, x.original]), [['es', false, true], ['en', false, false], ['pt-BR', false, false]]);
  assert.deepEqual(cleanTracks([t('pt', true)]).map((x) => [x.lang, x.auto, x.original]), [['pt', true, true]]);
  assert.deepEqual(cleanTracks([{ lang: '<b>' }, null]), []);
  assert.deepEqual(cleanTracks(undefined), []);
});

test('pickTrack: escolha da pessoa, idioma cantado, inglês com muitas traduções, português, primeira', () => {
  const sung = cleanTracks([t('pt-BR'), t('en'), t('en', true)]);
  assert.equal(pickTrack(sung).lang, 'en');
  assert.equal(pickTrack(sung, 'pt-BR').lang, 'pt-BR');
  assert.equal(pickTrack(sung, 'xx').lang, 'en');
  assert.equal(pickTrack(cleanTracks([t('de'), t('ar'), t('pt-BR'), t('en')])).lang, 'en');
  assert.equal(pickTrack(cleanTracks([t('en'), t('pt')])).lang, 'pt');
  assert.equal(pickTrack(cleanTracks([t('ja')])).lang, 'ja');
  assert.equal(pickTrack([]), null);
});

test('captionFor: entra sozinha só quando a letra não foi encontrada', () => {
  const captions = cleanTracks([t('pt')]);
  const on = (item) => Boolean(captionFor({ captions, ...item }));
  assert.ok(on({ lyricsStatus: 'none' }));
  assert.ok(on({ lyricsStatus: 'error' }));
  assert.ok(!on({ lyricsStatus: 'pending' }));
  assert.ok(!on({ lyricsStatus: 'found' }));
  assert.ok(on({ lyricsStatus: 'found', lyricsSource: 'youtube' }));
  assert.ok(!on({ lyricsStatus: 'none', lyricsSource: 'none' }), 'cantar sem letra');
  assert.ok(!on({ lyricsStatus: 'none', lyricsSource: 'lyrics' }), 'legenda desligada');
  assert.ok(!on({ lyricsStatus: 'none', captions: [] }));
  assert.equal(captionFor(null), null);
  const karaoke = { captions: cleanTracks([t('hi', true)]), lyricsStatus: 'none', video: { title: 'Evidências (Karaokê)', channel: '' } };
  assert.equal(captionFor(karaoke), null, 'a letra já está na imagem');
  assert.ok(captionFor({ ...karaoke, lyricsSource: 'youtube' }), 'a escolha da pessoa vale');
  assert.equal(captionFor({ ...karaoke, captions }), null);
  const playback = { ...karaoke, video: { title: 'Evidências (Playback)', channel: '' } };
  assert.equal(captionFor(playback), null, 'sem voz, a automática sai errada');
  assert.ok(captionFor({ ...playback, captions }), 'playback não tem letra na imagem');
});

test('captionLabel não repete que é automática', () => {
  assert.equal(captionLabel({ name: 'Português (gerada automaticamente)', auto: true }), 'Português, automática');
  assert.equal(captionLabel({ name: 'Inglês', auto: false }), 'Inglês');
});
