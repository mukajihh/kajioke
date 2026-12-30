# Plano: Versão 1.0 (MVP) com instaladores

**Spec**: [spec.md](./spec.md)

## Abordagem
Em vez de compilar um binário único (pkg/SEA, que complicam ESM e arquivos estáticos), cada pacote é
**uma pasta com o Node oficial + o app**, e o "executável" é o atalho do sistema que chama
`node/node app/scripts/iniciar.js`. É o mesmo Node de sempre, sem código nativo, e funciona igual nos três sistemas.

```
Karaoke Central/
  node/            node.exe (Windows) ou bin/node (macOS/Linux), versão LTS oficial
  app/             package.json, src/, public/, scripts/, node_modules/ (produção)
```

| Arquivo | Mudança |
|---|---|
| `src/paths.js` | `appHome()`, `userDataDir()` por sistema (lógica pura + testes) |
| `src/server.js` | dados em `KARAOKE_HOME/data`; mostra a versão |
| `src/stems.js`, `scripts/instalar-separacao.js` | `.separador` em `KARAOKE_HOME` |
| `scripts/iniciar.js` | iniciador dos atalhos: pasta do usuário, servidor único, abre a TV |
| `scripts/empacotar.js` | baixa o Node (cache em `dist/cache`), monta `dist/<os>-<arch>/`, gera `.zip`/`.tar.gz`; com `--instalador` chama o Inno Setup |
| `instaladores/windows/karaoke.iss` | Inno Setup: instala por usuário, atalhos, desinstalador |
| `instaladores/macos/` | `Info.plist` e o executável do `.app` (abre o Terminal com `iniciar.command`); o `.dmg`, com a janela descrita em `dmg/janela.py`, é feito com `dmgbuild` num Mac ou no CI |
| `instaladores/linux/` | `karaoke-central` (iniciador), `instalar.sh`, `.desktop` |
| `instaladores/icone.svg` → `.png/.ico` | ícone gerado no empacotamento |
| `.github/workflows/release.yml` | tag `v*` → Windows x64, macOS arm64 e x64, Linux x64 → GitHub Release |

## Verificação da Constituição
- **I. Local primeiro**: inalterado. **II. Multiplataforma**: `npm install` + `npm start` continua valendo; os instaladores só empacotam o mesmo Node oficial, sem binário nativo de terceiros. **V**: inalterado.
- **VII**: `src/paths.js` puro, com testes.
