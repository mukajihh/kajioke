import { test } from 'node:test';
import assert from 'node:assert/strict';
import { announcement, answerFor, cleanName, isConflict, sameSubnet } from '../src/address-name.js';

const me = { host: 'karaoke.local', address: '192.168.15.6', netmask: '255.255.255.0' };
const phone = { address: '192.168.15.20', port: 5353 };
const ask = (name, type = 'A') => ({ id: 7, questions: [{ name, type }] });

test('cleanName normaliza acentos, espaços e endereços colados', () => {
  assert.equal(cleanName('Festa do João'), 'festa-do-joao');
  assert.equal(cleanName(' http://Karaokê.local:3000/ '), 'karaoke');
  assert.equal(cleanName('--a__b--'), 'a-b');
  assert.equal(cleanName('casa.do.murillo'), 'casa-do-murillo');
});

test('cleanName limita o tamanho sem terminar em hífen', () => {
  assert.equal(cleanName('x'.repeat(60)).length, 24);
  assert.equal(cleanName(`${'x'.repeat(23)} y`), 'x'.repeat(23));
});

test('cleanName recusa nome sem letras nem números', () => {
  for (const bad of ['', '  ', '🎤', '---', null, undefined]) assert.throws(() => cleanName(bad), /letras ou números/);
});

test('sameSubnet compara pela máscara', () => {
  assert.equal(sameSubnet('192.168.15.6', '192.168.15.200', '255.255.255.0'), true);
  assert.equal(sameSubnet('192.168.15.6', '192.168.16.6', '255.255.255.0'), false);
  assert.equal(sameSubnet('26.1.2.3', '26.200.1.1', '255.0.0.0'), true);
});

test('responde ao próprio nome com o IP, sem diferenciar maiúsculas', () => {
  const r = answerFor(ask('Karaoke.LOCAL'), phone, me);
  assert.equal(r.to, null);
  assert.equal(r.packet.answers[0].data, '192.168.15.6');
  assert.equal(r.packet.answers[0].flush, true);
});

test('pergunta por IPv6 recebe "só existe IPv4"', () => {
  const r = answerFor(ask('karaoke.local', 'AAAA'), phone, me);
  assert.equal(r.packet.answers[0].type, 'NSEC');
  assert.deepEqual(r.packet.answers[0].data.rrtypes, ['A']);
});

test('ignora outros nomes, outros tipos e quem está em outra rede', () => {
  assert.equal(answerFor(ask('outro.local'), phone, me), null);
  assert.equal(answerFor(ask('karaoke.local', 'TXT'), phone, me), null);
  assert.equal(answerFor(ask('karaoke.local'), { address: '26.0.0.9', port: 5353 }, me), null);
});

test('consulta comum de DNS é respondida direto a quem perguntou, com id e pergunta', () => {
  const r = answerFor(ask('karaoke.local'), { ...phone, port: 40000 }, me);
  assert.deepEqual(r.to, { address: phone.address, port: 40000 });
  assert.equal(r.packet.id, 7);
  assert.equal(r.packet.questions.length, 1);
  assert.equal(r.packet.answers[0].flush, false);
  assert.ok(r.packet.answers[0].ttl <= 10);
});

test('conflito só quando outro computador responde pelo nome', () => {
  const own = ['192.168.15.6', '10.0.0.2'];
  assert.equal(isConflict(announcement('karaoke.local', '192.168.15.9'), 'karaoke.local', own), true);
  assert.equal(isConflict(announcement('karaoke.local', '10.0.0.2'), 'karaoke.local', own), false);
  assert.equal(isConflict(announcement('outro.local', '192.168.15.9'), 'karaoke.local', own), false);
  assert.equal(isConflict(announcement('karaoke.local', '192.168.15.9', 0), 'karaoke.local', own), false); // despedida
});
