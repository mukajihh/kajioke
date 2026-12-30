# Tarefas: Novo visual do celular e da TV

Formato: `- [x] T001 (#N) [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:012`).

## Fase 1: Fundação
- [x] T001 (#80) Base visual comum: cores, fontes Barlow, ícones e título pintado (`public/theme.css`, `public/fonts/`, `public/icons.svg`, `public/shared.js`)
- [x] T002 (#81) [H2] [H3] Minha vez, tempo da fila, título curto e `queuePanel:set` (`src/queue-eta.js`, `src/title.js`, `src/state.js`, `src/server.js`, testes, contrato)

## Fase 2: Celular
- [x] T003 (#82) [H1] [H2] Aba Cantar: busca, cartão da vez, já tocaram e painel de entrar na fila (`public/index.html`, `public/phone.*`)
- [x] T004 (#83) [H2] [H4] Aba Fila: tempos, arrastar, opções da música e aviso sem conexão (`public/index.html`, `public/phone.*`)
- [x] T005 (#84) [H3] Barra roxa e Controle: tempo, Som, Letra, Tela, espera da banda, trocar a letra e pular (`public/index.html`, `public/phone.*`)

## Fase 3: TV
- [x] T006 (#85) [H5] Começar, espera, trocar o endereço, próxima música e espera da banda (`public/tv.*`)
- [x] T007 (#86) [H5] Cantando: letra, próxima pessoa, fila aberta, menu do mouse e barra de reprodução (`public/tv.*`)

## Fase 4: Acabamento
- [x] T008 (#87) README e teste no navegador das telas do celular e da TV
- [x] T009 (#89) [H5] Contagem da TV: música em destaque, depois artista e quem canta (`src/title.js`, `public/tv.*`, testes)
- [x] T010 (#90) [H5] TV durante a música: música, artista e quem canta no canto; botões menores e barra maior (`public/tv.*`)
- [x] T011 (#91) Celular legível com o modo escuro forçado do navegador, sem barra de rolagem visível e com margens laterais de 20 px (`public/theme.css`, `public/phone.*`)
- [x] T012 (#96) Trocar a letra: a que está em uso fica sempre na primeira linha (`public/phone.js`)
- [x] T013 (#98) [H3] Controle do celular: topo e abas parados, só o conteúdo da aba rola; rolar sobre um volume não muda o volume (`public/phone.*`)
- [x] T014 (#99) Celular: em Cantar e Fila só a lista rola; mensagens de lista vazia no centro (`public/index.html`, `public/phone.*`)
- [x] T015 (#100) Fila do celular: o aviso de banda não separada aparece inteiro (`public/phone.css`)
- [x] T016 (#101) [H2] Fila do celular: título, artista, preparo da banda, tempo e quem canta, nessa ordem de destaque (`public/phone.*`)
- [x] T017 (#102) Celular: tudo alinhado na lateral pela medida do cartão roxo, 12 px (`public/phone.css`)
- [x] T018 (#103) Celular: o contorno amarelo aparece com o modo escuro forçado do navegador (`public/phone.css`)
- [x] T019 (#104) Celular: laterais com 16 px em todas as telas, no lugar dos 12 px da T017 (`public/phone.css`)
- [x] T020 (#105) TV: menu, barra, cursor e fila automática somem 1 s depois que o mouse para (`public/tv.js`)
- [x] T021 (#154) Celular: sem contorno de teclado ao tocar e título do Controle sem corte embaixo (`public/phone.*`)
