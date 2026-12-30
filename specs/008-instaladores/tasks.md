# Tarefas: Versão 1.0 (MVP) com instaladores

Formato: `- [x] T001 (#N) [P] [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:008`).

- [x] T001 [P] [H2] `KARAOKE_HOME` e pasta do usuário por sistema (`src/paths.js`, `src/server.js`, `src/stems.js`, `scripts/instalar-separacao.js`, testes)
- [x] T002 [H1] Iniciador dos atalhos: servidor único e abre a TV (`scripts/iniciar.js`, `scripts/separacao-app.js`)
- [x] T003 [H3] Empacotador com Node embutido e conferência SHA-256 (`scripts/empacotar.js`, `package.json`)
- [x] T004 [H1] Windows: Inno Setup por usuário, atalhos e desinstalador (`instaladores/windows/karaoke.iss`, ícone)
- [x] T005 [H1] macOS: `.app` + `.dmg` (`instaladores/macos/*`)
- [x] T006 [H1] Linux: `.tar.gz` com `instalar.sh` e atalhos `.desktop` (`instaladores/linux/*`)
- [x] T007 [H3] GitHub Actions: instaladores por tag `v*` (`.github/workflows/release.yml`)
- [x] T008 Versão 1.0.0, CHANGELOG e README
- [x] T009 [H1] [H3] macOS: janela de arrastar no `.dmg`, anexado a cada versão sem segurar a publicação (`instaladores/macos/dmg/*`, `scripts/empacotar.js`, `.github/workflows/release.yml`)
