# Instruções para agentes

Este projeto segue **Spec-Driven Development** (estilo GitHub Spec Kit).

1. Leia `.specify/memory/constitution.md` antes de qualquer mudança. Ela tem precedência.
2. Funcionalidade nova: crie `specs/NNN-nome/` a partir de `.specify/templates/` na ordem
   `spec.md` → `plan.md` → `tasks.md`. Só depois escreva código.
3. Cada tarefa de `tasks.md` vira uma issue com rótulo `spec:NNN`; commits e PRs referenciam a issue.
4. Ao concluir uma tarefa, marque `[x]` no `tasks.md`.
5. Lógica pura vai para `src/` com teste em `test/` (`npm test`, `node:test`). Sem build step no front.
6. Idioma de documentação, UI e mensagens: português (Brasil).
