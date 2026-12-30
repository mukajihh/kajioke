import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSong, lyricsQueries, sameArtist, sameTrack, versionOf } from '../src/song-info.js';

const short = (title, channel = '') => {
  const { artist, track, version } = parseSong({ title, channel });
  return [artist, track, version.kind, version.detail];
};

test('parseSong separa artista, música, versão e gravação', () => {
  assert.deepEqual(short('Marília Mendonça - Infiel (Vídeo Oficial)', 'Marília Mendonça'), ['Marília Mendonça', 'Infiel', 'normal', '']);
  assert.deepEqual(short('Jorge & Mateus - Pode Chorar - [DVD Ao Vivo Em Goiânia] - (Clipe Oficial)'), ['Jorge & Mateus', 'Pode Chorar', 'live', 'Goiânia']);
  assert.deepEqual(short('Coldplay - Yellow (Live in New York)'), ['Coldplay', 'Yellow', 'live', 'New York']);
  assert.deepEqual(short('Chitãozinho & Xororó - Evidências Ao Vivo em São Paulo'), ['Chitãozinho & Xororó', 'Evidências', 'live', 'São Paulo']);
  assert.deepEqual(short('Cássia Eller - Malandragem (Acústico MTV)'), ['Cássia Eller', 'Malandragem', 'acoustic', 'MTV']);
  assert.deepEqual(short('Marília Mendonça | Infiel | Ao Vivo', 'Marília Mendonça'), ['Marília Mendonça', 'Infiel', 'live', '']);
  assert.deepEqual(short('Tempo Perdido (Ao Vivo)', 'Legião Urbana - Topic'), ['Legião Urbana', 'Tempo Perdido', 'live', '']);
  assert.deepEqual(short('Queen-Bohemian Rhapsody(official music video)', 'Queen Music videos'), ['Queen', 'Bohemian Rhapsody', 'normal', '']);
  assert.deepEqual(short('Anitta feat. J Balvin - Downtown', ''), ['Anitta', 'Downtown', 'normal', '']);
  assert.deepEqual(short('Raça Negra - Cheia de Manias part. Thiaguinho'), ['Raça Negra', 'Cheia de Manias', 'normal', '']);
  assert.deepEqual(short('Katy Perry - Part Of Me'), ['Katy Perry', 'Part Of Me', 'normal', '']);
});

test('títulos comuns de sertanejo ao vivo', () => {
  assert.deepEqual(short('Henrique e Juliano - LIBERDADE PROVISÓRIA - DVD Ao Vivo No Ibirapuera'), ['Henrique e Juliano', 'LIBERDADE PROVISÓRIA', 'live', 'Ibirapuera']);
  assert.deepEqual(short('Regime Fechado - Simone & Simaria - Villa Mix Goiânia 2017 ( Ao Vivo )', 'VillaMix'), ['Regime Fechado', 'Simone & Simaria', 'live', 'Villa Mix Goiânia 2017']);
  assert.deepEqual(short('Matheus & Kauan - O Nosso Santo Bateu – Na Praia Ao Vivo'), ['Matheus & Kauan', 'O Nosso Santo Bateu', 'live', 'Praia']);
  assert.deepEqual(short('Ana Castela - Nosso Quadro (DVD Boiadeira Internacional)'), ['Ana Castela', 'Nosso Quadro', 'live', 'Boiadeira Internacional']);
});

test('parseSong entende os títulos de karaokê', () => {
  assert.deepEqual(short('KARAOKÊ - Tim Maia - Gostava Tanto de Você [Playback]'), ['Tim Maia', 'Gostava Tanto de Você', 'karaoke', '']);
  assert.deepEqual(short('Bohemian Rhapsody | Karaoke Version | KaraFun', 'KaraFun'), ['', 'Bohemian Rhapsody', 'karaoke', '']);
  assert.deepEqual(short('Legião Urbana - Tempo Perdido - Karaokê com violão', 'Sua Voz e Violão'), ['Legião Urbana', 'Tempo Perdido', 'karaoke', '']);
});

test('"live" no nome da música não vira versão', () => {
  assert.deepEqual(short('Oasis - Live Forever (Official Video)', 'Oasis'), ['Oasis', 'Live Forever', 'normal', '']);
  assert.deepEqual(short('Taylor Swift - Long Live', ''), ['Taylor Swift', 'Long Live', 'normal', '']);
  assert.deepEqual(short('Portugal. The Man - Live In The Moment', 'Portugal. The Man'), ['Portugal. The Man', 'Live In The Moment', 'normal', '']);
  assert.deepEqual(short('Wonderwall - Live at Wembley', 'Oasis'), ['Oasis', 'Wonderwall', 'live', 'Wembley']);
});

test('o canal diz quando o título é "Música - Artista"', () => {
  assert.deepEqual(short('Evidências - Chitãozinho & Xororó', 'Chitãozinho e Xororó'), ['Chitãozinho & Xororó', 'Evidências', 'normal', '']);
});

test('lyricsQueries vai da mais específica para a mais genérica, sem repetir', () => {
  const qs = (title) => lyricsQueries(parseSong({ title }));
  assert.deepEqual(qs('Chitãozinho & Xororó - Evidências (Ao Vivo em São Paulo)'), [
    { q: 'chitaozinho xororo evidencias ao vivo sao paulo' },
    { q: 'chitaozinho xororo evidencias ao vivo' },
    { track: 'Evidências', artist: 'Chitãozinho & Xororó' },
    { q: 'chitaozinho xororo evidencias' },
    { q: 'chitaozinho evidencias' },
    { q: 'evidencias' },
  ]);
  assert.deepEqual(qs('Queen - Bohemian Rhapsody'), [
    { track: 'Bohemian Rhapsody', artist: 'Queen' }, { q: 'queen bohemian rhapsody' }, { q: 'bohemian rhapsody' },
  ]);
});

test('sameArtist e sameTrack toleram grafia, mas não outra música', () => {
  assert.ok(sameArtist('Chitãozinho & Xororó', 'chitaozinho e xororo'));
  assert.ok(sameArtist('Queen', 'Queen & David Bowie'));
  assert.ok(!sameArtist('Queen', 'Queens of the Stone Age'));
  assert.ok(!sameArtist('', 'Queen'));
  assert.ok(sameTrack('Oceano - Ao Vivo', 'Oceano'));
  assert.ok(sameTrack('Satisfaction', "(I Can't Get No) Satisfaction"));
  assert.ok(!sameTrack('Hello', 'Hello Goodbye'));
  assert.ok(sameTrack('レモン', 'レモン') && !sameTrack('レモン', '春'));
});

test('versionOf usa o nome da música e o do disco', () => {
  assert.deepEqual(versionOf('Oceano (Ao Vivo no Montreux Jazz Festival 1997)'), { kind: 'live', detail: 'Montreux Jazz Festival 1997' });
  assert.deepEqual(versionOf('Malandragem', 'Acústico MTV'), { kind: 'acoustic', detail: 'MTV' });
  assert.deepEqual(versionOf('Live Forever', 'Definitely Maybe'), { kind: 'normal', detail: '' });
});

test('nome da música entre aspas japonesas (spec 021)', () => {
  assert.deepEqual(short('YOASOBI「アイドル」 Official Music Video', 'Ayase / YOASOBI'), ['YOASOBI', 'アイドル', 'normal', '']);
  assert.deepEqual(short('LiSA『紅蓮華』-MUSiC CLiP-（テレビアニメ「鬼滅の刃」オープニングテーマ）', 'LiSA Official'), ['LiSA', '紅蓮華', 'normal', '']);
  assert.deepEqual(short('「負けないで」Music Video', 'ZARD'), ['ZARD', '負けないで', 'normal', '']);
  assert.deepEqual(short('米津玄師 - Lemon「アンナチュラル」主題歌', ''), ['米津玄師', 'Lemon', 'normal', '']);
  assert.equal(parseSong({ title: 'Aimer「残響散歌」Live at 武道館' }).version.kind, 'live');
});

test('títulos de clipes coreanos (spec 021)', () => {
  assert.deepEqual(short("BLACKPINK - 'Kill This Love' M/V", 'BLACKPINK').slice(0, 1), ['BLACKPINK']);
  assert.ok(sameTrack(short("BLACKPINK - 'Kill This Love' M/V", 'BLACKPINK')[1], 'Kill This Love'));
  assert.deepEqual(short('BIGBANG - 뱅뱅뱅 (BANG BANG BANG) M/V', 'BIGBANG'), ['BIGBANG', '뱅뱅뱅', 'normal', '']);
  assert.deepEqual(short("Girls' Generation 소녀시대 'Gee' MV", 'SMTOWN'), ["Girls' Generation 소녀시대", 'Gee', 'normal', '']);
  assert.deepEqual(short("NewJeans (뉴진스) 'Ditto' Performance Video", 'HYBE LABELS'), ['NewJeans', 'Ditto', 'normal', '']);
  assert.deepEqual(short("TAEYEON 태연 'INVU' Live Clip", 'TAEYEON').slice(0, 3), ['TAEYEON 태연', 'INVU', 'live']);
  assert.deepEqual(short("Guns N' Roses - Sweet Child O' Mine"), ["Guns N' Roses", "Sweet Child O' Mine", 'normal', '']);
  assert.ok(lyricsQueries(parseSong({ title: "SHINee 샤이니 'Ring Ding Dong' MV" })).some((x) => x.q === 'shinee ring ding dong'));
  assert.equal(short("Knockin' on Heaven's Door", "Guns N' Roses")[1], "Knockin' on Heaven's Door");
});
