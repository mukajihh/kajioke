# Tarefas: Garantir acesso dos celulares na rede local

Formato: `- [x] T001 (#32) [P] [H1] Descrição (arquivos)`. `(#N)` = issue no GitHub.

## Fase 1: História 1 — Diagnóstico (P1)
- [x] T001 (#32) [P] [H1] Análise pura de perfis de rede e checagem no Windows (`src/netcheck.js`, `test/netcheck.test.js`)
- [x] T002 (#33) [H1] Aviso no terminal e em `/api/info`, faixa na TV (`src/server.js`, `public/tv.*`)

## Fase 2: História 2 — Liberar com um comando (P2)
- [x] T003 (#34) [H2] `npm run liberar-rede` com regra restrita à porta e sub-rede local, e `--remover` (`scripts/liberar-rede.js`)

## Fase 3: Acabamento
- [x] T004 (#35) [P] README: "O celular não conecta" (firewall, rede Pública, isolamento de clientes)
