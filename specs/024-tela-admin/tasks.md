# Tarefas: Tela de admin

Formato: `- [ ] T001 (#N) [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:024`).

## Fase 1: Fundação
- [ ] T001 (#181) [H3] Configurações em arquivo próprio, com os valores de hoje como iniciais e testes (`src/settings.js`)
- [ ] T002 (#182) [H1] PIN definido ou sorteado e mostrado no terminal, acesso do computador e limite de tentativas, com testes (`src/admin-access.js`, `src/server.js`)
- [ ] T003 (#183) [H1] Permissão conferida em todos os eventos do servidor (`src/server.js`, `src/admin-access.js`)
- [ ] T004 (#184) [H1] Página do admin com o menu e a entrada por PIN no celular (`public/admin.*`)

## Fase 2: Festa
- [ ] T005 (#185) [H3] Limite de músicas por pessoa (sem limite, 0, 1, 2…) e revezamento, os dois desligados no início, com testes (`src/turns.js`, `src/state.js`)
- [ ] T006 (#186) [H3] Seção Festa: regras, quem está na fila com congelar e festa nova (`public/admin.*`, `src/state.js`)
- [ ] T007 (#187) [H3] Celular dos convidados sem os controles que são só do admin (`public/phone.js`, `public/index.html`)

## Fase 3: Som
- [ ] T008 (#188) [H4] Seção Som: som inicial, volumes, limite de espaço e apagar músicas preparadas (`public/admin.*`, `src/stems.js`)
- [ ] T009 (#189) [H4] Escolher o modelo de separação, com tempo, download e coro ligado ou não (`public/admin.*`, `src/stems.js`)

## Fase 4: TV e Letra
- [ ] T010 (#190) [H5] Seções TV e Letra com o exemplo ao lado (`public/admin.*`, `src/queue-eta.js`, `public/tv.js`)

## Fase 5: Rede, instalação e acabamento
- [ ] T011 (#191) [H1] Seção Rede e acesso: endereço, rede, QR code e trocar PIN (`public/admin.*`)
- [ ] T012 (#192) [H2] Definir o PIN no instalador do Windows (`scripts/definir-pin.js`, `instaladores/windows/karaoke.iss`)
- [ ] T013 (#193) [H6] Conferir no computador e em celulares reais, com e sem PIN, e atualizar o README
