// Atualização automática (spec 025): consulta, baixa, confere, troca a versão e volta atrás se a nova não abrir.
// Usado por scripts/iniciar.js (ao abrir), por src/server.js (pelo admin) e por scripts/atualizar.js (Windows).
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { FEED, installLayout, pickUpdate } from './update.js';
import { readJson, writeJson } from './json-file.js';
import { portsToTry } from './port.js';

const CHECK_MS = 3000;    // consulta ao abrir
const STALL_MS = 30000;   // download parado
const HEALTH_MS = 60000;  // tempo para a versão nova responder
const HANDOFF = 'KARAOKE_ATUALIZANDO';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Recado de uma versão para a outra: { from, to, failed, byAdmin, access }. Vai pelo ambiente do processo, que não aparece
 * na lista de processos nem vai para o disco, e some assim que é lido.
 */
let received;
export function handoff(env = process.env) {
  if (received === undefined) {
    try { received = JSON.parse(env[HANDOFF]); } catch { received = null; }
    delete env[HANDOFF];
  }
  return received;
}

/** Endereço de publicação de ensaio, só neste computador (scripts/ensaiar-atualizacao.js). */
function trialFeed(env) {
  const url = env.KARAOKE_ATUALIZACAO_ENSAIO;
  return /^http:\/\/127\.0\.0\.1:\d+\/$/.test(url || '') ? { feed: `${url}latest.json`, downloads: url } : null;
}

export class Updater {
  /** @param {{root: string, home: string, env?: object, fetch?: typeof fetch, log?: Console, platform?: string, arch?: string, execPath?: string}} o */
  constructor({ root, home, env = process.env, fetch: get = fetch, log = console, platform = process.platform, arch = process.arch, execPath = process.execPath }) {
    Object.assign(this, { get, log, platform, arch, env });
    this.current = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
    this.layout = installLayout(root, execPath, platform);
    this.dir = path.join(home, 'atualizacao');
    this.memory = path.join(home, 'data', 'atualizacao.json');
    Object.assign(this, { feed: FEED, downloads: undefined }, trialFeed(env));
    this.latest = null;     // versão nova que serve aqui
    this.checkedAt = 0;     // última consulta que deu certo
    this.status = 'idle';   // idle, checking, downloading, installing
    this.progress = 0;
    this.error = '';
    this.onChange = () => {};
  }

  _set(change) { Object.assign(this, change); this.onChange(); }

  /** O que o admin mostra. */
  publicState() {
    const { current, latest, checkedAt, status, progress, error } = this;
    return { current, latest: latest && { version: latest.version, notes: latest.notes }, checked: checkedAt > 0, status, progress, error, blocked: this.blocked() };
  }

  /** Por que este Kajiokê não consegue se trocar sozinho; '' = consegue. */
  blocked() {
    if (!this.layout) return 'Este Kajiokê roda pelo código. Atualize com git pull.';
    const parent = path.dirname(this.layout.base);
    // O macOS abre de uma pasta temporária o app que não foi arrastado para Aplicativos.
    const moved = this.platform === 'darwin' && (/\/AppTranslocation\//.test(parent) || parent.startsWith('/Volumes/'));
    try {
      if (moved) throw new Error('fora do lugar');
      for (const dir of [parent, this.layout.base]) fs.accessSync(dir, fs.constants.W_OK);
      return '';
    } catch {
      return this.platform === 'darwin' ? 'Arraste o Kajioke para Aplicativos para ele poder se atualizar.' : `Sem permissão para trocar a versão em ${parent}.`;
    }
  }

  /** Consulta a última publicação. Nunca lança: sem internet, fica o que já se sabia. */
  async check(ms = CHECK_MS) {
    if (this.status !== 'idle') return this.latest;
    this._set({ status: 'checking', error: '' });
    try {
      const res = await this.get(this.feed, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'kajioke' }, signal: AbortSignal.timeout(ms) });
      if (!res.ok) throw new Error(`o GitHub respondeu ${res.status}`);
      const release = await res.json();
      this._set({ checkedAt: Date.now(), latest: pickUpdate(release, { current: this.current, platform: this.platform, arch: this.arch, refused: this._refused(), downloads: this.downloads }) });
    } catch {
      this.error = 'Não deu para procurar uma versão nova. Confira a internet.';
    }
    this._set({ status: 'idle' });
    return this.latest;
  }

  _refused() { const r = readJson(this.memory)?.refused; return Array.isArray(r) ? r : []; }

  /** Baixa e confere a versão nova. O arquivo conferido fica guardado: se a troca ficar para depois, não baixa de novo. */
  download(update = this.latest) {
    this._downloading ||= this._download(update).finally(() => { this._downloading = null; });
    return this._downloading;
  }

  async _download(update) {
    const file = path.join(this.dir, update.name);
    this._set({ status: 'downloading', progress: 0, error: '' });
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      for (const old of fs.readdirSync(this.dir)) if (/^Kajioke-/.test(old) && old !== update.name) fs.rmSync(path.join(this.dir, old), { force: true });
      if (await sha256(file) !== update.sha256) await this._fetchTo(file, update);
      this._set({ progress: 100 });
      return file;
    } catch (err) {
      this.error = err.code === 'ENOSPC' ? 'Falta espaço em disco para baixar a versão nova.' : err.friendly || 'Não deu para baixar a versão nova. Confira a internet.';
      throw new Error(this.error, { cause: err });
    } finally {
      this._set({ status: 'idle' });
    }
  }

  async _fetchTo(file, update) {
    const part = `${file}.part`;
    const stop = new AbortController();
    let timer;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), STALL_MS); };
    alive();
    try {
      const res = await this.get(update.url, { headers: { 'user-agent': 'kajioke' }, signal: stop.signal });
      if (!res.ok) throw new Error(`download respondeu ${res.status}`);
      const hash = createHash('sha256');
      let got = 0;
      const count = new Transform({ transform: (chunk, _enc, done) => {
        alive();
        hash.update(chunk);
        got += chunk.length;
        const progress = update.size ? Math.min(99, Math.floor((got / update.size) * 100)) : 0;
        if (progress !== this.progress) this._set({ progress });
        done(null, chunk);
      } });
      await pipeline(Readable.fromWeb(res.body), count, fs.createWriteStream(part), { signal: stop.signal });
      if (hash.digest('hex') !== update.sha256) throw Object.assign(new Error('SHA-256 diferente'), { friendly: 'O arquivo baixado veio com defeito e foi descartado.' });
      fs.renameSync(part, file);
    } finally {
      clearTimeout(timer);
      fs.rmSync(part, { force: true });
    }
  }

  /** Só uma janela atualiza por vez. Devolve false se outra já está nisso. */
  lock() {
    const file = path.join(this.dir, 'trava');
    fs.mkdirSync(this.dir, { recursive: true });
    try { const pid = Number(fs.readFileSync(file, 'utf8')); if (pid && pid !== process.pid && isAlive(pid)) return false; } catch { /* sem trava */ }
    fs.writeFileSync(file, String(process.pid));
    return true;
  }

  unlock() { fs.rmSync(path.join(this.dir, 'trava'), { force: true }); }

  /**
   * Troca a versão e abre a nova nesta janela. Chame com o servidor já parado; só volta quando o Kajiokê for encerrado.
   * @param {string} file pacote conferido
   * @param {{args?: string[], byAdmin?: boolean, access?: object}} [o] access: PIN sorteado e celulares do admin
   */
  async install(file, { args = [], byAdmin = false, access } = {}) {
    const plan = { platform: this.platform, dir: this.dir, memory: this.memory, layout: this.layout, file, args, from: this.current, to: this.latest.version, notes: this.latest.notes, note: { byAdmin, access } };
    this._set({ status: 'installing' });
    this.log.log(`Instalando o Kajiokê ${plan.to}…`);
    if (this.platform === 'win32') return startRunner(plan, this.env);
    return applyPlan(plan, { env: this.env, log: this.log });
  }

  /** Apaga o que sobrou da última troca. Chamado quando esta versão já abriu bem. */
  cleanup() {
    if (!this.layout) return;
    for (const dir of [backupOf(this.layout.base), stageOf(this.layout.base), path.join(this.dir, 'executor')]) {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* no Windows, o executor ainda pode estar aberto */ }
    }
  }
}

let shared;
/** O mesmo Updater para o iniciador e para o servidor, que rodam no mesmo processo. */
export const sharedUpdater = (o) => (shared ||= new Updater(o));

async function sha256(file) {
  if (!fs.existsSync(file)) return '';
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
function isAlive(pid) { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } }

// Ao lado do app, para a troca ser só renomear. O ponto esconde a pasta do Launchpad e do Finder.
const sibling = (base, what) => path.join(path.dirname(base), `.${path.basename(base)}.${what}`);
const backupOf = (base) => sibling(base, 'anterior');
const stageOf = (base) => sibling(base, 'nova');

/** Windows: o node.exe em uso não pode ser trocado. Uma cópia dele, em outra janela, faz a troca depois que este processo fecha. */
function startRunner(plan, env) {
  const runner = path.join(plan.dir, 'executor');
  fs.rmSync(runner, { recursive: true, force: true });
  fs.mkdirSync(runner, { recursive: true });
  fs.copyFileSync(plan.layout.node, path.join(runner, 'node.exe'));
  for (const f of ['src', 'package.json', path.join('scripts', 'atualizar.js')]) fs.cpSync(path.join(plan.layout.cwd, f), path.join(runner, f), { recursive: true });
  const { note, ...rest } = plan;
  writeJson(path.join(runner, 'plano.json'), { ...rest, pid: process.pid });
  // "start" abre outra janela, que continua depois que esta fecha. O PIN vai pelo ambiente, fora do arquivo e da linha de comando.
  const r = spawnSync('cmd.exe', ['/d', '/s', '/c', `"start "Kajiokê" "${path.join(runner, 'node.exe')}" "${path.join(runner, 'scripts', 'atualizar.js')}""`],
    { windowsVerbatimArguments: true, stdio: 'ignore', windowsHide: true, cwd: runner, env: { ...env, [HANDOFF]: JSON.stringify(note) } });
  if (r.error || r.status !== 0) throw r.error || new Error('não deu para abrir a janela da atualização');
  process.exit(0);
}

/** Troca, abre a nova e, se ela não responder, volta a anterior. Só termina quando o Kajiokê fecha. */
export async function applyPlan(plan, { env = process.env, log = console, healthMs = HEALTH_MS } = {}) {
  const { layout, from, to, note } = plan;
  const swap = plan.platform === 'win32' ? swapWindows : swapUnix;
  let child = null;
  let failed = false;
  try {
    swap(plan);
    child = open(layout, plan.args, env, { from, to, notes: plan.notes, ...note });
    if (!(await answers(child, to, portsToTry(env), healthMs))) throw new Error('a versão nova não respondeu');
    fs.rmSync(plan.file, { force: true });
    fs.rmSync(backupOf(layout.base), { recursive: true, force: true });
  } catch (err) {
    failed = true;
    log.error(`\nO Kajiokê ${to} não abriu: ${err.message}. Voltando para a ${from}…\n`);
    if (child) await stop(child);
    restore(plan);
    // Se nem deu para trocar (disco cheio, permissão), a versão pode ser tentada de novo. Se não abriu, não.
    if (child) refuse(plan.memory, to);
    child = open(layout, plan.args, env, { from, to, failed, ...note });
  } finally {
    fs.rmSync(path.join(plan.dir, 'trava'), { force: true });
  }
  process.exit(await ended(child));
}

function refuse(file, version) {
  const saved = readJson(file) || {};
  writeJson(file, { ...saved, refused: [...new Set([...(saved.refused || []), version])] });
}

function swapUnix({ platform, file, layout: { base } }) {
  const stage = stageOf(base);
  const backup = backupOf(base);
  for (const dir of [stage, backup]) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(stage);
  try {
    run(...(platform === 'darwin' ? ['/usr/bin/ditto', ['-x', '-k', file, stage]] : ['tar', ['-xzf', file, '-C', stage]]));
    const fresh = path.join(stage, platform === 'darwin' ? 'Kajioke.app' : 'Kajioke');
    if (!fs.existsSync(fresh)) throw new Error('o pacote veio incompleto');
    fs.renameSync(base, backup);
    fs.renameSync(fresh, base);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

function swapWindows({ file, layout: { base } }) {
  fs.rmSync(backupOf(base), { recursive: true, force: true });
  fs.cpSync(base, backupOf(base), { recursive: true });
  // Sem telas e com as mesmas escolhas da instalação anterior (atalhos).
  run(file, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-', `/DIR=${base}`]);
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} terminou com código ${r.status}`);
}

function restore({ layout: { base } }) {
  const backup = backupOf(base);
  if (!fs.existsSync(backup)) return; // a troca nem começou
  fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  fs.renameSync(backup, base);
}

/** Abre o Kajiokê nesta mesma janela. */
function open({ node, script, cwd }, args, env, note) {
  const child = spawn(node, [script, ...args], { cwd, stdio: 'inherit', env: { ...env, [HANDOFF]: JSON.stringify(note) } });
  child.on('error', () => {});
  child.done = new Promise((resolve) => { child.once('exit', (code) => resolve(code ?? 1)); child.once('error', () => resolve(1)); });
  child.done.then(() => { child.over = true; });
  // Ctrl+C já chega aos dois; este processo só espera o Kajiokê gravar a fila e sair.
  for (const sig of ['SIGINT', 'SIGTERM']) { process.removeAllListeners(sig); process.on(sig, () => { child.asked = true; if (sig === 'SIGTERM') child.kill(sig); }); }
  return child;
}
const ended = (child) => child.done;

async function stop(child) {
  if (child.over) return;
  child.kill();
  await Promise.race([child.done, wait(5000)]);
  if (!child.over) { child.kill('SIGKILL'); await Promise.race([child.done, wait(5000)]); }
}

/** A versão nova está respondendo? Se a pessoa fechar no meio, não é defeito dela. */
async function answers(child, version, ports, ms) {
  for (const end = Date.now() + ms; Date.now() < end; await wait(300)) {
    if (child.asked) return true;
    if (child.over) return false;
    for (const port of ports) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/info`, { signal: AbortSignal.timeout(1500) });
        if (res.ok && (await res.json()).version === version) return true;
      } catch { /* ainda abrindo */ }
    }
  }
  return false;
}

/** Janela separada do Windows: espera o Kajiokê fechar e troca (scripts/atualizar.js). */
export async function runPlan(runner) {
  const plan = readJson(path.join(runner, 'plano.json'));
  if (!plan?.layout?.base || !plan.file) throw new Error('falta o plano da atualização');
  plan.note = handoff() || {};
  console.log(`Atualizando o Kajiokê para a versão ${plan.to}. Ele abre sozinho nesta janela em instantes…`);
  for (let i = 0; i < 100 && isAlive(plan.pid); i++) await wait(300);
  await applyPlan(plan);
}
