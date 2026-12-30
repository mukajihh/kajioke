#!/usr/bin/env node
// Gera o app instalável (spec 008): Node.js oficial + o karaokê, sem compilar nada.
//
//   npm run empacotar -- --os win   --arch x64   [--instalador]   → dist/Kajioke-Setup-<v>-x64.exe (Inno Setup)
//   npm run empacotar -- --os mac   --arch arm64 [--instalador]   → dist/Kajioke-<v>-mac-arm64.dmg (só no macOS)
//   npm run empacotar -- --os linux --arch x64                    → dist/Kajioke-<v>-linux-x64.tar.gz
//
// Sem --os/--arch, usa o sistema atual. --node <versão> fixa o Node (padrão: LTS mais recente).
// Sem --instalador, deixa só a pasta montada em dist/<os>-<arch>/ (e o .tar.gz no Linux).
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CACHE = path.join(DIST, 'cache');
const INST = path.join(ROOT, 'instaladores');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = pkg.version;
const DMGBUILD = '2.0.0'; // só para o .dmg, no macOS
const APP_FILES = ['package.json', 'package-lock.json', 'LICENSE', 'README.md', 'src', 'public', 'scripts', 'extensao'];

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def;
}
const flag = (name) => process.argv.includes(`--${name}`);

const OS = arg('os', { win32: 'win', darwin: 'mac', linux: 'linux' }[process.platform]);
const ARCH = arg('arch', process.arch === 'arm64' ? 'arm64' : 'x64');
if (!['win', 'mac', 'linux'].includes(OS) || !['x64', 'arm64'].includes(ARCH)) {
  console.error('Uso: npm run empacotar -- --os win|mac|linux --arch x64|arm64 [--instalador]');
  process.exit(2);
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' && /^(npm|npx)$/.test(cmd), ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} saiu com código ${r.status}`);
}
const step = (m) => console.log(`\n▸ ${m}`);

async function download(url, dest) {
  if (fs.existsSync(dest)) return dest;
  console.log(`  baixando ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download falhou (${res.status}): ${url}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(`${dest}.part`, Buffer.from(await res.arrayBuffer()));
  fs.renameSync(`${dest}.part`, dest);
  return dest;
}

async function nodeVersion() {
  const fixed = arg('node');
  if (fixed) return fixed.startsWith('v') ? fixed : `v${fixed}`;
  const index = await (await fetch('https://nodejs.org/dist/index.json')).json();
  return index.find((r) => r.lts).version;
}

/** Baixa e confere (SHA-256) o Node oficial; devolve a pasta extraída. */
async function getNode(version) {
  const plat = { win: 'win', mac: 'darwin', linux: 'linux' }[OS];
  const ext = OS === 'win' ? 'zip' : OS === 'mac' ? 'tar.gz' : 'tar.xz';
  const name = `node-${version}-${plat}-${ARCH}`;
  if (ext === 'tar.xz' && process.platform === 'win32') throw new Error('o pacote Linux precisa ser gerado no Linux ou no macOS (o tar do Windows não abre .tar.xz); o GitHub Actions faz isso');
  const base = `https://nodejs.org/dist/${version}`;
  const file = await download(`${base}/${name}.${ext}`, path.join(CACHE, `${name}.${ext}`));
  const sums = await (await fetch(`${base}/SHASUMS256.txt`)).text();
  const want = sums.split('\n').find((l) => l.endsWith(`  ${name}.${ext}`))?.split(' ')[0];
  const got = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (!want || want !== got) { fs.rmSync(file); throw new Error(`SHA-256 do Node não confere (${name}.${ext})`); }
  const out = path.join(CACHE, name);
  // Extrai só o executável e a licença (o resto traz symlinks que o tar do Windows não cria).
  const bin = OS === 'win' ? `${name}/node.exe` : `${name}/bin/node`;
  if (!fs.existsSync(path.join(CACHE, bin))) run('tar', ['-xf', file, '-C', CACHE, bin, `${name}/LICENSE`]);
  return out;
}

function copy(src, dest) {
  fs.cpSync(src, dest, { recursive: true, filter: (p) => !/[\\/](\.DS_Store|node_modules)$/.test(p) });
}

async function main() {
  console.log(`🎤 Empacotando Kajiokê ${VERSION} para ${OS}-${ARCH}`);
  const version = await nodeVersion();
  step(`Node.js ${version}`);
  const nodeDir = await getNode(version);

  const stage = path.join(DIST, `${OS}-${ARCH}`);
  fs.rmSync(stage, { recursive: true, force: true });
  // Layout comum: <base>/node e <base>/app. No macOS, <base> é o Resources do .app.
  const appBundle = path.join(stage, 'Kajioke.app');
  const base = OS === 'mac' ? path.join(appBundle, 'Contents', 'Resources') : path.join(stage, 'Kajioke');
  fs.mkdirSync(path.join(base, 'node'), { recursive: true });

  step('Copiando o Node');
  if (OS === 'win') {
    fs.copyFileSync(path.join(nodeDir, 'node.exe'), path.join(base, 'node', 'node.exe'));
  } else {
    fs.mkdirSync(path.join(base, 'node', 'bin'), { recursive: true });
    fs.copyFileSync(path.join(nodeDir, 'bin', 'node'), path.join(base, 'node', 'bin', 'node'));
    fs.chmodSync(path.join(base, 'node', 'bin', 'node'), 0o755);
  }
  fs.copyFileSync(path.join(nodeDir, 'LICENSE'), path.join(base, 'node', 'LICENSE'));

  step('Copiando o app e as dependências de produção');
  const app = path.join(base, 'app');
  for (const f of APP_FILES) copy(path.join(ROOT, f), path.join(app, f));
  const npmArgs = ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'];
  // Via "npm run", usa o npm-cli.js direto (evita shell no Windows); senão o npm do PATH.
  if (process.env.npm_execpath?.endsWith('.js')) run(process.execPath, [process.env.npm_execpath, ...npmArgs], { cwd: app });
  else run('npm', npmArgs, { cwd: app });
  // O pacote do kuromoji traz 23 MB de testes; o app só usa src/ e dict/ (spec 021).
  for (const d of ['test', 'demo', 'example', 'build']) fs.rmSync(path.join(app, 'node_modules', 'kuromoji', d), { recursive: true, force: true });

  if (OS === 'win') await packWindows(base);
  if (OS === 'mac') await packMac(appBundle, base, stage);
  if (OS === 'linux') await packLinux(base, stage);
}

async function packWindows(base) {
  fs.copyFileSync(path.join(INST, 'icone.ico'), path.join(base, 'icone.ico'));
  if (!flag('instalador')) return console.log(`\n✅ Pasta pronta: ${base}`);
  const candidates = [process.env.ISCC, 'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe', 'C:\\Program Files\\Inno Setup 6\\ISCC.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Inno Setup 6', 'ISCC.exe')].filter(Boolean);
  const iscc = candidates.find((p) => fs.existsSync(p));
  if (!iscc) throw new Error('Inno Setup 6 não encontrado. Instale com: winget install JRSoftware.InnoSetup');
  step('Gerando o instalador com o Inno Setup');
  // O Inno Setup só entende acentos em UTF-8 com BOM.
  const iss = path.join(DIST, 'karaoke.iss');
  fs.writeFileSync(iss, `\uFEFF${fs.readFileSync(path.join(INST, 'windows', 'karaoke.iss'), 'utf8')}`);
  run(iscc, [`/DAppVersion=${VERSION}`, `/DSourceDir=${base}`, `/DOutputDir=${DIST}`, `/DIconFile=${path.join(INST, 'icone.ico')}`, '/Qp', iss]);
  console.log(`\n✅ ${path.join(DIST, `Kajioke-Setup-${VERSION}-x64.exe`)}`);
}

async function packMac(appBundle, base, stage) {
  const contents = path.join(appBundle, 'Contents');
  fs.mkdirSync(path.join(contents, 'MacOS'), { recursive: true });
  fs.writeFileSync(path.join(contents, 'Info.plist'), fs.readFileSync(path.join(INST, 'macos', 'Info.plist'), 'utf8').replaceAll('__VERSION__', VERSION));
  for (const [src, dest] of [['karaoke-central', path.join(contents, 'MacOS', 'karaoke-central')], ['iniciar.command', path.join(base, 'iniciar.command')]]) {
    fs.copyFileSync(path.join(INST, 'macos', src), dest);
    fs.chmodSync(dest, 0o755);
  }
  for (const name of ['Instalar separação de voz.command', 'Esconder os cards do YouTube.command']) {
    const extra = path.join(stage, name);
    fs.copyFileSync(path.join(INST, 'macos', name), extra);
    fs.chmodSync(extra, 0o755);
  }
  if (process.platform !== 'darwin') {
    // Fora do Mac não há iconutil/codesign/hdiutil: monta o .icns na mão e entrega um .zip.
    // O executável do .app é um script e o node oficial já vem assinado, então roda sem assinar.
    fs.writeFileSync(path.join(base, 'AppIcon.icns'), pngToIcns(fs.readFileSync(path.join(INST, 'icone.png'))));
    if (!flag('instalador')) return console.log(`\n✅ .app montado: ${appBundle}`);
    step('Gerando o .zip (o .dmg só sai num Mac)');
    const zip = path.join(DIST, `Kajioke-${VERSION}-mac-${ARCH}.zip`);
    fs.rmSync(zip, { force: true });
    run('zip', ['-qry', zip, '.'], { cwd: stage }); // -y mantém links; o zip guarda as permissões de execução
    return console.log(`\n✅ ${zip}`);
  }
  step('Ícone e assinatura ad-hoc');
  const iconset = path.join(DIST, 'AppIcon.iconset');
  fs.rmSync(iconset, { recursive: true, force: true });
  fs.mkdirSync(iconset);
  for (const s of [16, 32, 128, 256, 512]) {
    run('sips', ['-z', String(s), String(s), path.join(INST, 'icone.png'), '--out', path.join(iconset, `icon_${s}x${s}.png`)], { stdio: 'ignore' });
    run('sips', ['-z', String(s * 2), String(s * 2), path.join(INST, 'icone.png'), '--out', path.join(iconset, `icon_${s}x${s}@2x.png`)], { stdio: 'ignore' });
  }
  run('iconutil', ['-c', 'icns', iconset, '-o', path.join(base, 'AppIcon.icns')]);
  run('codesign', ['--force', '--deep', '--sign', '-', appBundle]);
  if (!flag('instalador')) return console.log(`\n✅ ${appBundle}`);
  step('Gerando o .dmg');
  const dmg = path.join(DIST, `Kajioke-${VERSION}-mac-${ARCH}.dmg`);
  fs.rmSync(dmg, { force: true });
  // O dmgbuild monta a janela (fundo, seta e posição dos ícones) sem precisar controlar o Finder.
  const recursos = path.join(INST, 'macos', 'dmg');
  run(dmgbuild(), ['-s', path.join(recursos, 'janela.py'), '-D', `stage=${stage}`, '-D', `recursos=${recursos}`, 'Kajiokê', dmg]);
  console.log(`\n✅ ${dmg}`);
}

/** Instala o dmgbuild num Python isolado em dist/cache e devolve o caminho do executável. */
function dmgbuild() {
  const venv = path.join(CACHE, `dmgbuild-${DMGBUILD}`);
  const bin = path.join(venv, 'bin', 'dmgbuild');
  if (!fs.existsSync(bin)) {
    run('python3', ['-m', 'venv', venv]);
    run(path.join(venv, 'bin', 'python'), ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', `dmgbuild==${DMGBUILD}`]);
  }
  return bin;
}

// .icns com uma única imagem PNG 512x512 (tipo ic09): cabeçalho 'icns' + tamanho total, depois tipo + tamanho + dados.
function pngToIcns(png) {
  const entry = Buffer.alloc(8);
  entry.write('ic09', 0, 'ascii');
  entry.writeUInt32BE(8 + png.length, 4);
  const head = Buffer.alloc(8);
  head.write('icns', 0, 'ascii');
  head.writeUInt32BE(16 + png.length, 4);
  return Buffer.concat([head, entry, png]);
}

async function packLinux(base, stage) {
  for (const f of ['karaoke-central', 'instalar.sh']) {
    fs.copyFileSync(path.join(INST, 'linux', f), path.join(base, f));
    fs.chmodSync(path.join(base, f), 0o755);
  }
  fs.copyFileSync(path.join(INST, 'icone.png'), path.join(base, 'icone.png'));
  step('Gerando o .tar.gz');
  const out = path.join(DIST, `Kajioke-${VERSION}-linux-${ARCH}.tar.gz`);
  run('tar', ['-czf', out, '-C', stage, 'Kajioke']);
  console.log(`\n✅ ${out}`);
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}\n`);
  process.exit(1);
});
