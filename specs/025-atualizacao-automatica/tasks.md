# Tarefas: Atualização automática

Formato: `- [ ] T001 (#N) [H1] Descrição`. `(#N)` = issue no GitHub (rótulo `spec:025`).

- [x] T001 (#198) [H1] Emendar o princípio I da Constituição, em PR próprio (`.specify/memory/constitution.md`)
- [ ] T002 (#199) [H1] Consultar a última versão e escolher o pacote do sistema, com testes (`src/update.js`)
- [ ] T003 (#200) [H2] Baixar com limite de tempo e conferir o SHA-256 (`scripts/atualizar.js`)
- [ ] T004 (#201) [H1] Trocar a versão no Mac e no Linux e reabrir, com volta automática (`scripts/atualizar.js`, `scripts/iniciar.js`)
- [ ] T005 (#202) [H1] Trocar a versão no Windows com o instalador silencioso, com volta automática (`scripts/atualizar.js`, `instaladores/windows/karaoke.iss`)
- [ ] T006 (#203) [H3] Versão instalada, botões de procurar e atualizar e opção de desligar no admin (`public/admin.html`, `public/admin.js`, `src/settings.js`)
- [ ] T007 (#204) [H2] Testar nos três sistemas com uma versão real, sem internet, com download cortado e com pacote defeituoso
