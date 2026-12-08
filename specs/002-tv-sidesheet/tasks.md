# Tarefas: Painel lateral da fila na TV

**Entrada**: [spec.md](./spec.md), [plan.md](./plan.md)

Formato: `- [x] T001 (#26) [P] [H1] Descrição (arquivos)`. `[P]` = paralelizável; `(#N)` = issue no GitHub.

## Fase 1: Fundação
- [x] T001 (#26) [P] Função pura de tempo estimado até cada item da fila (`src/queue-eta.js`, `test/queue-eta.test.js`)
- [x] T002 (#27) [P] Modo do painel no estado (`auto`/`pinned`/`hidden`), ciclo e persistência (`src/state.js`, `test/state.test.js`)

## Fase 2: História 1 — Ver a fila na TV (P1)
- [x] T003 (#28) [H1] Painel lateral na TV com música atual, progresso, próximos, espera estimada, "+N" e estado vazio (`public/tv.*`)

## Fase 3: História 2 — Não atrapalhar (P1)
- [x] T004 (#29) [H2] Modo automático: mostrar em mudanças, transição e início da música; letra se ajusta ao painel (`public/tv.js`, `public/tv.css`)

## Fase 4: História 3 — Escolher o modo (P2)
- [x] T005 (#30) [H3] Evento `queuePanel:cycle`, botão no celular e tecla F na TV (`src/server.js`, `public/phone.js`, `public/tv.js`)

## Fase 5: Ajuste pós-entrega
- [x] T006 [H1] Cartão "A seguir" sempre visível no canto superior direito (`public/tv.*`) — RF-007
- [x] T007 [H1] Histórico de músicas tocadas no painel da tela de espera (`public/tv.*`) — RF-008
- [x] T008 Ícone de tela cheia na tela de espera (`public/tv.*`) — RF-009
