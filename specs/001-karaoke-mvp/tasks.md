# Tarefas: Karaokê Central (MVP)

**Entrada**: [spec.md](./spec.md), [plan.md](./plan.md), [contracts/](./contracts/)

Formato: `- [ ] T001 [P] [H1] Descrição (arquivos)`. `[P]` = paralelizável; `(#N)` = issue no GitHub.
Cada tarefa corresponde a uma issue no GitHub com o rótulo `spec:001`.

## Fase 1: Fundação
- [x] T001 (#15) Configurar projeto Node (package.json, ESM, scripts `start`/`dev`/`test`, .gitignore, editorconfig)
- [x] T002 (#16) [P] Store de estado: fila, player, histórico, mover/remover/avançar, persistência JSON com debounce (`src/state.js`, `test/state.test.js`)
- [x] T003 (#17) [P] Utilidades de rede: IPs IPv4 locais e QR code (`src/network.js`)

## Fase 2: História 1 — Enfileirar pelo celular (P1)
- [x] T004 (#1) [P] [H1] Busca no YouTube via youtubei.js com modo karaokê e resolução de link colado (`src/youtube.js`, `test/youtube.test.js`)
- [x] T005 (#2) [H1] Servidor HTTP + Socket.IO com rotas `/api/*` e eventos `queue:*` (`src/server.js`)
- [x] T006 (#3) [H1] Página do celular: busca, resultados, adicionar com nome lembrado, fila ao vivo (`public/index.html`, `public/phone.*`)

## Fase 3: História 2 — Tocar na TV (P1)
- [x] T007 (#4) [H2] Página da TV com IFrame Player, autoplay após "Começar", avanço automático, TV principal (`public/tv.*`)
- [x] T008 (#5) [H2] Tela de espera com QR code/endereço e tela "Próximo cantor"
- [x] T009 (#6) [H2] Tratar vídeos não incorporáveis (erros 101/150) pulando e avisando

## Fase 4: História 3 — Letras sincronizadas (P1)
- [x] T010 (#7) [P] [H3] Parser LRC, limpeza de título e pontuação de candidatos LRCLIB (`src/lyrics.js`, `test/lyrics.test.js`)
- [x] T011 (#8) [H3] Buscar letra automaticamente ao enfileirar e atualizar `lyricsStatus`
- [x] T012 (#9) [H3] Sobreposição de letra na TV (linha atual + próxima, letra estática como fallback)
- [x] T013 (#10) [H3] Ajuste de atraso ±0,5 s e ligar/desligar letra pelo celular
- [x] T014 (#11) [H3] Trocar a letra de um item buscando no LRCLIB pelo celular

## Fase 5: História 4 — Controles (P2)
- [x] T015 (#12) [H4] Play/pause/pular/reiniciar pelo celular
- [x] T016 (#13) [H4] Reordenar e remover itens da fila

## Fase 6: História 5 e acabamento
- [x] T017 (#14) [H5] Restaurar fila ao reiniciar o servidor
- [x] T018 (#18) [P] README com instalação por sistema operacional, firewall e modo quiosque
- [x] T019 (#19) [P] CI no GitHub Actions rodando `npm test` em Windows, macOS e Linux

## Backlog (pós-MVP, não faz parte desta spec)
- Fila justa alternando cantores
- Endereço `karaoke.local` via mDNS
- Letras `.lrc` locais como fonte adicional
- PIN para controles administrativos
- Atalho para iniciar em modo quiosque
