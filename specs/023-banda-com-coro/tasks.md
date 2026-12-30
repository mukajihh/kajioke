# Tarefas: Banda com coro e modelos de separação

Formato: `- [ ] T001 (#N) [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:023`).

- [x] T001 (#170) [H1] Guardar o som pedido em cada música e ler a fila antiga, com testes (`src/state.js`, `src/word-timing.js`, `src/audio-source.js`)
- [x] T002 (#171) [H1] Cache separado para só a banda e banda com coro (`src/stems-plan.js`, `src/stems.js`, `src/server.js`)
- [x] T003 (#172) [H2] Tabela de modelos e padrão por computador, com volta ao padrão em caso de falha (`src/stem-models.js`, `src/stems.js`)
- [x] T004 (#173) [H1] Modelo e emenda suave de 1 s no script de separação, com a versão da biblioteca fixa (`scripts/separar.py`, `scripts/instalar-separacao.js`)
- [x] T005 (#174) [H3] Medir e guardar o tempo de preparo por modelo (`src/stem-models.js`, `src/stems.js`)
- [x] T006 (#175) [H1] Três opções de som no celular, ao entrar na fila e na música (`public/index.html`, `public/phone.*`)
- [x] T007 (#176) [H1] Etiqueta e avisos da TV com "Banda com coro" (`src/audio-source.js`, `public/tv.js`)
- [ ] T008 (#178) [H2] Medir no Windows com NVIDIA e definir o padrão de lá (a partir de 4 de janeiro)
- [ ] T009 (#180) [H2] Medir a memória do Rápido e tentar reduzir para computadores com 8 GB (`scripts/separar.py`)
