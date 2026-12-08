#!/usr/bin/env node
// npm run instalar-separacao → prepara o recurso opcional "voz e banda separadas" (spec 007).
//
// 1. Confere yt-dlp, ffmpeg e uv. Se faltar: no Windows instala com winget, no macOS com Homebrew;
//    no Linux mostra o comando.
// 2. Cria um Python isolado em .separador/ (nada é instalado no Python do sistema) com
//    audio-separator e PyTorch (CUDA quando há placa NVIDIA).
// 3. Grava .separador/config.json com os caminhos, que o servidor lê ao iniciar.
//
// Ocupa de 1 GB (só CPU) a ~5 GB (com CUDA), mais ~640 MB do modelo no primeiro uso.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { which } from '../src/stems.js';
import { appHome } from '../src/paths.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEP = path.join(appHome(ROOT), '.separador'); // no app instalado, fica na pasta do usuário (spec 008)
const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const TORCH_CUDA_INDEX = 'https://download.pytorch.org/whl/cu128';

const TOOLS = {
  ytdlp: { bin: 'yt-dlp', winget: 'yt-dlp.yt-dlp', brew: 'yt-dlp', linux: 'pipx install yt-dlp  (ou baixe em https://github.com/yt-dlp/yt-dlp/releases)' },
  ffmpeg: { bin: 'ffmpeg', winget: 'Gyan.FFmpeg', brew: 'ffmpeg', linux: 'sudo apt install ffmpeg' },
  uv: { bin: 'uv', winget: 'astral-sh.uv', brew: 'uv', linux: 'curl -LsSf https://astral.sh/uv/install.sh | sh' },
};

const log = (msg) => console.log(`\n▸ ${msg}`);

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} ${args.slice(0, 3).join(' ')}… saiu com código ${r.status}`);
}

/** Procura um .exe instalado pelo winget (o PATH deste processo não vê instalações novas). */
function findWinget(bin) {
  const local = process.env.LOCALAPPDATA;
  if (!local) return null;
  const links = path.join(local, 'Microsoft', 'WinGet', 'Links', `${bin}.exe`);
  if (fs.existsSync(links)) return links;
  const base = path.join(local, 'Microsoft', 'WinGet', 'Packages');
  const walk = (dir, depth) => {
    if (depth > 4) return null;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of entries) if (e.isFile() && e.name.toLowerCase() === `${bin}.exe`) return path.join(dir, e.name);
    for (const e of entries) if (e.isDirectory()) { const f = walk(path.join(dir, e.name), depth + 1); if (f) return f; }
    return null;
  };
  return walk(base, 0);
}

function locate(key) {
  const t = TOOLS[key];
  return which(t.bin) || (IS_WIN ? findWinget(t.bin) : null) ||
    (IS_MAC ? ['/opt/homebrew/bin', '/usr/local/bin'].map((d) => path.join(d, t.bin)).find((p) => fs.existsSync(p)) : null);
}

function ensureTool(key) {
  let p = locate(key);
  if (p) { console.log(`  ✔ ${TOOLS[key].bin}: ${p}`); return p; }
  const t = TOOLS[key];
  if (IS_WIN && which('winget')) {
    log(`Instalando ${t.bin} com winget…`);
    run('winget', ['install', '--id', t.winget, '-e', '--accept-source-agreements', '--accept-package-agreements', '--disable-interactivity']);
  } else if (IS_MAC && which('brew')) {
    log(`Instalando ${t.bin} com Homebrew…`);
    run('brew', ['install', t.brew]);
  } else {
    throw new Error(`Falta ${t.bin}. Instale com:\n    ${IS_WIN ? `winget install ${t.winget}` : IS_MAC ? `brew install ${t.brew}` : t.linux}\n  e rode de novo.`);
  }
  p = locate(key);
  if (!p) throw new Error(`Instalei ${t.bin}, mas não achei o executável. Abra um terminal novo e rode de novo.`);
  console.log(`  ✔ ${t.bin}: ${p}`);
  return p;
}

function main() {
  console.log('🎤 Karaokê Central: preparando a separação de voz e banda (opcional)');
  console.log(`   Pasta: ${SEP}`);
  fs.mkdirSync(SEP, { recursive: true });
  log('Conferindo ferramentas');
  const ytdlp = ensureTool('ytdlp');
  const ffmpeg = ensureTool('ffmpeg');
  const uv = ensureTool('uv');

  // Tudo do Python fica dentro de .separador (ignorado pelo git).
  const env = { ...process.env, UV_PYTHON_INSTALL_DIR: path.join(SEP, 'python'), UV_CACHE_DIR: path.join(SEP, 'cache') };
  const venv = path.join(SEP, 'venv');
  const python = path.join(venv, IS_WIN ? 'Scripts/python.exe' : 'bin/python');
  if (!fs.existsSync(python)) {
    log('Criando Python 3.12 isolado em .separador/venv');
    run(uv, ['venv', venv, '--python', '3.12', '--managed-python'], { env });
  }

  const nvidia = Boolean(which('nvidia-smi'));
  log(`Instalando audio-separator (${nvidia ? 'GPU NVIDIA' : IS_MAC ? 'Apple/CPU' : 'CPU'})`);
  run(uv, ['pip', 'install', '--python', python, nvidia ? 'audio-separator[gpu]' : 'audio-separator[cpu]', 'audioread'], { env });
  const hasCudaTorch = () => spawnSync(python, ['-I', '-c', 'import torch, sys; sys.exit(0 if torch.cuda.is_available() else 1)'], { stdio: 'ignore' }).status === 0;
  if (nvidia && !hasCudaTorch()) {
    log('Instalando PyTorch com CUDA (download grande, alguns minutos)');
    run(uv, ['pip', 'install', '--python', python, '--reinstall', 'torch', 'torchvision', 'torchaudio', '--index-url', TORCH_CUDA_INDEX], { env });
  }

  log('Conferindo');
  run(python, ['-I', '-c', 'import torch, audio_separator; print("  PyTorch", torch.__version__, "| GPU:", "sim" if torch.cuda.is_available() else "não")']);

  fs.writeFileSync(path.join(SEP, 'config.json'), JSON.stringify({ ytdlp, ffmpeg, python }, null, 2));
  console.log('\n✅ Pronto! Feche e abra o karaokê de novo (ou npm start). O terminal deve mostrar "Voz e banda: separação ligada".');
  console.log('   O modelo de separação (~640 MB) é baixado na primeira música.\n');
}

try {
  main();
} catch (err) {
  console.error(`\n❌ ${err.message}\n`);
  process.exitCode = 1;
}
