import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVideoId, toResult, resolveVideo, classifyVideo, rankResults } from '../src/youtube.js';
import { videoNodes, toDetails } from '../src/youtube.js';

test('parseVideoId aceita os formatos comuns de link', () => {
  const id = 'dQw4w9WgXcQ';
  for (const s of [
    id,
    `https://www.youtube.com/watch?v=${id}&t=10s`,
    `youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://music.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
  ]) assert.equal(parseVideoId(s), id, s);
  assert.equal(parseVideoId('evidencias'), null);
  assert.equal(parseVideoId('https://vimeo.com/123'), null);
});

test('toResult normaliza um nó de vídeo do youtubei.js', () => {
  const r = toResult({
    video_id: 'abcdefghijk', title: { toString: () => 'Título' }, author: { name: 'Canal' },
    duration: { seconds: 125, text: '2:05' }, is_live: false,
  });
  assert.deepEqual(r, {
    videoId: 'abcdefghijk', title: 'Título', channel: 'Canal', duration: 125, durationText: '2:05',
    thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg', isLive: false,
    officialArtist: false,
  });
});

test('resolveVideo usa oEmbed e sobrevive a falhas', async () => {
  const ok = await resolveVideo('https://youtu.be/abcdefghijk', async () => ({
    ok: true, json: async () => ({ title: 'T', author_name: 'A' }),
  }));
  assert.equal(ok.title, 'T');
  const offline = await resolveVideo('abcdefghijk', async () => { throw new Error('offline'); });
  assert.equal(offline.videoId, 'abcdefghijk');
  assert.equal(await resolveVideo('nada'), null);
});

test('classifyVideo separa oficial, karaokê e outros', () => {
  const k = (title, channel, officialArtist = false) => classifyVideo({ title, channel, officialArtist });
  assert.equal(k('Evidências', 'Chitãozinho & Xororó - Topic'), 'oficial');
  assert.equal(k('Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official'), 'oficial');
  assert.equal(k('Someone Like You', 'AdeleVEVO'), 'oficial');
  assert.equal(k('Azul da Cor do Mar', 'Tim Maia', true), 'oficial');
  assert.equal(k('Evidências - Chitãozinho e Xororó (Karaokê Version)', 'Singer! Karaokê'), 'karaoke');
  assert.equal(k('Bohemian Rhapsody (Official Karaoke)', 'Sing King'), 'karaoke');
  assert.equal(k('Bohemian Rhapsody', 'KaraFun Karaoke', true), 'karaoke');
  assert.equal(k('Evidências (Ao Vivo)', 'fã clube'), 'outro');
});

test('rankResults põe oficiais primeiro, karaokê por último, sem repetir', () => {
  const v = (videoId, title, channel) => ({ videoId, title, channel });
  const plain = [v('a', 'Música (Ao Vivo)', 'Fã'), v('b', 'Música (Clipe Oficial)', 'Artista'), v('c', 'Música Karaokê', 'K')];
  const kara = [v('c', 'Música Karaokê', 'K'), v('d', 'Música Playback', 'P'), v('e', 'Música', 'Artista - Topic')];
  const r = rankResults([plain, kara]);
  assert.deepEqual(r.map((x) => x.videoId), ['b', 'e', 'a', 'c', 'd']);
  assert.deepEqual(r.map((x) => x.kind), ['oficial', 'oficial', 'outro', 'karaoke', 'karaoke']);
  assert.equal(rankResults([plain, kara], 2).length, 2);
});

test('videoNodes entende o formato novo LockupView e ignora playlists', () => {
  const lockup = {
    type: 'LockupView', content_type: 'VIDEO', content_id: 'abcdefghijk',
    metadata: { title: { toString: () => 'Evidências' }, metadata: { metadata_rows: [{ metadata_parts: [{ text: { toString: () => 'Chitãozinho & Xororó' } }] }] } },
    duration: { text: '4:41', seconds: 281 },
  };
  const playlist = { type: 'LockupView', content_type: 'PLAYLIST', content_id: 'PLxyz' };
  const nodes = videoNodes([lockup, playlist, { type: 'Video', video_id: 'zzzzzzzzzzz' }, { type: 'Shelf' }]);
  assert.equal(nodes.length, 2);
  const r = toResult(nodes[0]);
  assert.deepEqual([r.videoId, r.title, r.channel, r.duration], ['abcdefghijk', 'Evidências', 'Chitãozinho & Xororó', 281]);
});

test('toDetails lê duração e legendas (spec 018)', () => {
  const track = (language_code, name, kind) => ({ language_code, name: { toString: () => name }, kind });
  const info = { basic_info: { duration: 238 }, captions: { caption_tracks: [track('en', 'Inglês'), track('pt', 'Português (gerada automaticamente)', 'asr')] } };
  const d = toDetails(info);
  assert.equal(d.duration, 238);
  assert.deepEqual(d.captions.map((t) => [t.lang, t.auto]), [['en', false], ['pt', true]]);
  assert.deepEqual(toDetails({}), { duration: 0, captions: [] });
});
