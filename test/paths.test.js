import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { userDataDir, appHome } from '../src/paths.js';

test('userDataDir por sistema', () => {
  assert.equal(userDataDir('win32', { APPDATA: 'C:\\Users\\a\\AppData\\Roaming' }, 'C:\\Users\\a'), 'C:\\Users\\a\\AppData\\Roaming\\Karaoke Central');
  assert.equal(userDataDir('darwin', {}, '/Users/a'), '/Users/a/Library/Application Support/Karaoke Central');
  assert.equal(userDataDir('linux', {}, '/home/a'), '/home/a/.local/share/karaoke-central');
  assert.equal(userDataDir('linux', { XDG_DATA_HOME: '/x' }, '/home/a'), '/x/karaoke-central');
});

test('appHome: KARAOKE_HOME > empacotado > pasta do projeto', () => {
  const root = path.resolve('projeto');
  assert.equal(appHome(root, {}), root);
  assert.equal(appHome(root, { KARAOKE_HOME: 'outra' }), path.resolve('outra'));
  assert.equal(appHome(root, { KARAOKE_PACKAGED: '1' }, 'linux').endsWith('karaoke-central'), true);
});
