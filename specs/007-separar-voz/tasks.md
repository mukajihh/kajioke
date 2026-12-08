# Tarefas: Separar voz e banda

Formato: `- [x] T001 (#50) (#N) [P] [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:007`).

- [x] T001 Constituição 2.0.0: recursos opcionais e processamento local de áudio (`.specify/memory/constitution.md`)
<<<<<<< HEAD
- [x] T002 (#51) [P] [H1] Lógica pura da fila de separação e do cache (`src/stems-plan.js`, testes)
- [x] T003 (#52) [H1] `StemsService`: detecção, download, separação e cache (`src/stems.js`, `scripts/separar.py`)
- [x] T004 (#53) [H2] `player.mix` e evento `mix:set`; rota `/stems`; `stems` no estado (`src/state.js`, `src/server.js`, testes)
- [x] T005 (#54) [H1] TV: faixas em sincronia com o vídeo mudo e controle Som na barra (`public/tv.*`)
- [x] T006 (#55) [H2] [H3] Celular: linha Som e status da separação na fila (`public/index.html`, `public/phone.*`)
- [x] T007 (#56) Instalador `npm run instalar-separacao` e README (`scripts/instalar-separacao.js`, `package.json`, `README.md`)
=======
- [x] T002 [P] [H1] Lógica pura da fila de separação e do cache (`src/stems-plan.js`, testes)
- [x] T003 [H1] `StemsService`: detecção, download, separação e cache (`src/stems.js`, `scripts/separar.py`)
- [x] T004 [H2] `player.mix` e evento `mix:set`; rota `/stems`; `stems` no estado (`src/state.js`, `src/server.js`, testes)
- [x] T005 [H1] TV: faixas em sincronia com o vídeo mudo e controle Som na barra (`public/tv.*`)
- [x] T006 [H2] [H3] Celular: linha Som e status da separação na fila (`public/index.html`, `public/phone.*`)
- [x] T007 Instalador `npm run instalar-separacao` e README (`scripts/instalar-separacao.js`, `package.json`, `README.md`)

## Ajustes após o primeiro uso
- [x] T008 TV espera a separação na tela "Próxima música" e botão "Tocar já com áudio original" (public/*, src/server.js) — RF-010
>>>>>>> 2a94821 (feat: TV espera a separação de voz antes de tocar, com botão Tocar já (spec 007 RF-010))
