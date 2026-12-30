# Tarefas: Tela da TV mais discreta

Formato: `- [x] T001 (#N) [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:019`).

- [x] T001 (#130) [H1] Faixa única no alto, menu, barra e avisos menores (`public/tv.*`)
- [x] T002 (#131) [H1] Vídeo visível até o fim, sem a cobertura dos últimos segundos (`public/tv.*`)
- [x] T003 (#132) [H2] Etiqueta com a origem do som (`src/audio-source.js`, `public/tv.*`)
- [x] T004 (#133) [H3] Contagem de 5 segundos (`src/queue-eta.js`)
- [x] T005 (#134) [H4] Fila sempre oculta ao iniciar (`src/state.js`, `src/queue-eta.js`)
- [ ] T006 (#135) [H1] Conferir com vídeos de karaokê reais do YouTube
- [x] T007 (#144) [H1] Letra escondida sozinha em vídeos de karaokê (`src/burned-lyrics.js`, `src/state.js`, `public/*`)
- [x] T008 (#145) [H5] Nome da música em destaque, em qualquer ordem do título (`src/song-artist.js`, `src/title.js`, `public/tv.js`)
