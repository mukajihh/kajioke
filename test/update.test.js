// Atualização automática (spec 025).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installLayout, isNewer, packageName, pickUpdate } from '../src/update.js';
import { Updater, handoff } from '../src/updater.js';

const URL_ = 'https://github.com/mukajihh/kajioke/releases/download/v1.4.0/';
const release = (o = {}, asset = {}) => ({ tag_name: 'v1.4.0', assets: [{ name: 'Kajioke-1.4.0-linux-x64.tar.gz', digest: `sha256:${'a'.repeat(64)}`, size: 3, browser_download_url: `${URL_}Kajioke-1.4.0-linux-x64.tar.gz`, ...asset }], ...o });
const here = { current: '1.3.0', platform: 'linux', arch: 'x64' };

test('compara versões por número, e nunca volta para uma menor nem para uma de teste', () => {
  assert.ok(isNewer('v1.10.0', '1.9.9'));
  assert.ok(isNewer('2.0.0', '1.9.9'));
  for (const v of ['1.3.0', '1.2.9', '1.4.0-rc.1', '', null]) assert.equal(isNewer(v, '1.3.0'), false, String(v));
});

test('cada sistema tem o seu pacote', () => {
  assert.equal(packageName('1.4.0', 'win32', 'arm64'), 'Kajioke-Setup-1.4.0-x64.exe');
  assert.equal(packageName('1.4.0', 'darwin', 'arm64'), 'Kajioke-1.4.0-mac-arm64.zip');
  assert.equal(packageName('1.4.0', 'linux', 'x64'), 'Kajioke-1.4.0-linux-x64.tar.gz');
  assert.equal(packageName('1.4.0', 'freebsd', 'x64'), null);
});

test('só serve publicação final, com o arquivo deste sistema, resumo e endereço do repositório', () => {
  assert.equal(pickUpdate(release(), here).version, '1.4.0');
  const no = (r, o = {}) => assert.equal(pickUpdate(r, { ...here, ...o }), null);
  no(release(), { current: '1.4.0' });
  no(release(), { arch: 'arm64' });
  no(release(), { refused: ['1.4.0'] });
  no(release({ prerelease: true }));
  no(release({ assets: [] }));
  no(release({}, { digest: null }));
  no(release({}, { browser_download_url: 'https://exemplo.com/Kajioke-1.4.0-linux-x64.tar.gz' }));
  no(null);
});

test('acha a pasta do app instalado em cada sistema; pelo código, nenhuma', () => {
  assert.equal(installLayout('/x/karaoke-central-app/app', '/x/karaoke-central-app/node/bin/node', 'linux').base, '/x/karaoke-central-app');
  assert.equal(installLayout('/Applications/Kajioke.app/Contents/Resources/app', '/Applications/Kajioke.app/Contents/Resources/node/bin/node', 'darwin').base, '/Applications/Kajioke.app');
  assert.equal(installLayout('C:\\P\\Kajioke\\app', 'c:\\p\\kajioke\\node\\node.exe', 'win32').base, 'C:\\P\\Kajioke');
  assert.equal(installLayout('/home/ana/kajioke', '/usr/bin/node', 'linux'), null);
});

function setup(t, reply) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kajioke-upd-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"version":"1.3.0"}');
  let downloads = 0;
  const body = Buffer.from('pacote');
  const digest = createHash('sha256').update(body).digest('hex');
  const get = async (url) => {
    if (!url.startsWith(URL_)) return reply ? reply() : Response.json(release({}, { digest: `sha256:${digest}`, size: body.length }));
    downloads += 1;
    return new Response(get.body ?? body);
  };
  const u = new Updater({ root: dir, home: dir, env: {}, fetch: get, platform: 'linux', arch: 'x64', execPath: '/usr/bin/node', log: { log() {}, error() {} } });
  return { u, get, dir, count: () => downloads };
}

test('sem internet ou com erro do GitHub, não lança e não oferece nada', async (t) => {
  for (const reply of [() => { throw new TypeError('fetch failed'); }, () => new Response('', { status: 403 }), () => new Response('<html>')]) {
    const { u } = setup(t, reply);
    assert.equal(await u.check(), null);
    assert.match(u.publicState().error, /Confira a internet/);
    assert.equal(u.status, 'idle');
  }
});

test('baixa uma vez, confere e guarda para a próxima abertura', async (t) => {
  const { u, count, dir } = setup(t);
  await u.check();
  const file = await u.download();
  assert.equal(fs.readFileSync(file, 'utf8'), 'pacote');
  await u.download();
  assert.equal(count(), 1);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'atualizacao')), [path.basename(file)]);
});

test('arquivo com defeito é descartado', async (t) => {
  const { u, get, dir } = setup(t);
  get.body = 'paco';
  await u.check();
  await assert.rejects(u.download(), /com defeito/);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'atualizacao')), []);
  assert.equal(u.status, 'idle');
});

test('versão que não abriu aqui não é oferecida de novo', async (t) => {
  const { u, dir } = setup(t);
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'atualizacao.json'), '{"refused":["1.4.0"]}');
  assert.equal(await u.check(), null);
});

test('só uma janela atualiza por vez, e trava de processo morto não vale', (t) => {
  const { u, dir } = setup(t);
  const file = path.join(dir, 'atualizacao', 'trava');
  assert.ok(u.lock());
  fs.writeFileSync(file, String(process.ppid));
  assert.equal(u.lock(), false);
  fs.writeFileSync(file, String(spawnSync(process.execPath, ['-e', '']).pid));
  assert.ok(u.lock());
});

test('pelo código, explica como atualizar', (t) => {
  assert.match(setup(t).u.blocked(), /git pull/);
});

test('o recado da troca some do ambiente depois de lido', () => {
  const env = { KARAOKE_ATUALIZANDO: '{"to":"1.4.0"}' };
  assert.equal(handoff(env).to, '1.4.0');
  assert.deepEqual(env, {});
});
