import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVideoId, toResult, resolveVideo } from '../src/youtube.js';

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
