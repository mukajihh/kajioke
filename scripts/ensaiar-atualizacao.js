#!/usr/bin/env node
// Ensaio da atualização com o app empacotado de verdade (spec 025, T007). Usado no GitHub Actions; serve também num computador:
//   node scripts/ensaiar-atualizacao.js <pasta ou app instalado> <pacote da versão nova> <versão nova>
// Serve o pacote em 127.0.0.1, em vez do GitHub, e usa dados numa pasta temporária.
//   Pacote bom:           sai da versão antiga para a nova só abrindo, e a fila continua.
//   Pacote com defeito:   KARAOKE_ENSAIO=defeito · o app novo não abre, e a versão antiga volta.
//   Arquivo corrompido:   KARAOKE_ENSAIO=corrompido · nada é trocado.
//   Pelo admin:           KARAOKE_ENSAIO=admin · troca com o Kajiokê já aberto.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { packageName } from '../src/update.js';

const [target, file, version] = process.argv.slice(2);
const kind = process.env.KARAOKE_ENSAIO || 'bom';
const PORT = Number(process.env.PORT) || 3124;
const win = process.platform === 'win32';
const inside = process.platform === 'darwin' ? path.join(path.resolve(target), 'Contents', 'Resources') : path.resolve(target);
const node = path.join(inside, 'node', ...(win ? ['node.exe'] : ['bin', 'node']));
const installed = () => JSON.parse(fs.readFileSync(path.join(inside, 'app', 'package.json'), 'utf8')).version;
const old = installed();

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kajioke-ensaio-'));
fs.mkdirSync(path.join(home, 'data'));
const song = { id: 'ensaio', singer: 'Ana', video: { videoId: 'aaaaaaaaaaa', title: 'Música do ensaio', channel: '', duration: 200 }, lyricsStatus: 'none' };
fs.writeFileSync(path.join(home, 'data', 'state.json'), JSON.stringify({ queue: [song, { ...song, id: 'ensaio2' }], history: [], player: {} }));

const body = fs.readFileSync(file);
const name = packageName(version, process.platform, process.arch);
const sha = createHash('sha256').update(body).digest('hex');
const feed = createServer((req, res) => {
  if (req.url === `/${name}`) return res.end(kind === 'corrompido' ? body.subarray(0, body.length >> 1) : body);
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ tag_name: `v${version}`, assets: [{ name, size: body.length, digest: `sha256:${sha}`, browser_download_url: `http://127.0.0.1:${feed.address().port}/${name}` }] }));
});
await new Promise((r) => { feed.listen(0, '127.0.0.1', r); });

if (kind === 'admin') fs.writeFileSync(path.join(home, 'data', 'config.json'), '{"autoUpdate":false}');
const env = { ...process.env, KARAOKE_HOME: home, KARAOKE_ABRIR_TV: '0', PORT: String(PORT), KARAOKE_ATUALIZACAO_ENSAIO: `http://127.0.0.1:${feed.address().port}/` };
const app = spawn(node, [path.join(inside, 'app', 'scripts', 'iniciar.js')], { cwd: path.join(inside, 'app'), env, stdio: 'inherit' });

const get = async (route) => (await fetch(`http://127.0.0.1:${PORT}${route}`, { signal: AbortSignal.timeout(2000) })).json();
async function until(want, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 500))) {
    try { if ((await get('/api/info')).version === want) return; } catch { /* trocando */ }
  }
  throw new Error(`a versão ${want} não respondeu em ${seconds} s (instalada: ${installed()})`);
}

/** Pede a atualização como a página do admin faz, com o cliente do Socket.IO que o próprio Kajiokê serve. */
async function askAdmin() {
  const io = await loadClient();
  const socket = io(`http://127.0.0.1:${PORT}`, { transports: ['websocket'] });
  const ask = (event) => new Promise((r) => { socket.emit(event, {}, r); });
  let last;
  socket.on('admin:state', (a) => { last = a; });
  await ask('admin:hello');
  for (let i = 0; i < 40 && !last?.update.latest; i++) await new Promise((r) => { setTimeout(r, 250); });
  const res = await ask('admin:update');
  if (!res.ok) throw new Error(`admin: ${res.error}`);
  const { drawnPin } = last;
  return { pin: async () => { // o PIN sorteado continua o mesmo, e a conexão volta sozinha
    for (let i = 0; i < 40 && last.version !== version; i++) { if (socket.connected) await ask('admin:hello'); await new Promise((r) => { setTimeout(r, 250); }); }
    socket.close();
    return last.drawnPin === drawnPin;
  } };
}
async function loadClient() {
  const code = await (await fetch(`http://127.0.0.1:${PORT}/socket.io/socket.io.js`)).text();
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

let ok = false;
try {
  const good = kind === 'bom' || kind === 'admin';
  let admin;
  if (kind === 'admin') { await until(old, 60); admin = await askAdmin(); }
  await until(good ? version : old, 170);
  if (installed() !== (good ? version : old)) throw new Error(`instalada: ${installed()}`);
  const state = await get('/api/state');
  const songs = [state.player.current, ...state.queue].filter(Boolean).map((i) => i.id);
  if (songs.join() !== 'ensaio,ensaio2') throw new Error(`a fila mudou: ${songs}`);
  if (admin && !(await admin.pin())) throw new Error('o PIN sorteado mudou');
  if (kind === 'defeito' && !JSON.parse(fs.readFileSync(path.join(home, 'data', 'atualizacao.json'), 'utf8')).refused.includes(version)) throw new Error('a versão com defeito não foi anotada');
  await new Promise((r) => { setTimeout(r, 1500); });
  const left = fs.readdirSync(path.dirname(path.resolve(target))).filter((f) => /\.(anterior|nova)$/.test(f));
  if (left.length) throw new Error(`sobrou: ${left}`);
  console.log(`\n✅ Ensaio "${kind}": ${old} → ${installed()}`);
  ok = true;
} catch (err) {
  console.error(`\n❌ Ensaio "${kind}": ${err.message}`);
}
feed.close();
// No Windows, o Kajiokê novo roda em outra janela: fecha só o que saiu das pastas do ensaio.
if (win) {
  const dirs = [path.resolve(target), home].map((d) => `$_.Path -like '${d.replaceAll("'", "''")}\\*'`).join(' -or ');
  spawn('powershell', ['-NoProfile', '-Command', `Get-Process node | Where-Object { ${dirs} } | Stop-Process -Force`], { stdio: 'inherit' }).on('exit', () => process.exit(ok ? 0 : 1));
}
else { app.once('exit', () => { fs.rmSync(home, { recursive: true, force: true }); process.exit(ok ? 0 : 1); }); app.kill('SIGTERM'); setTimeout(() => process.exit(1), 10000).unref(); }
