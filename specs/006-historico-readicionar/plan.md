# Plano: Histórico no celular e readicionar música

**Spec**: [spec.md](./spec.md)

| Arquivo | Mudança |
|---|---|
| `src/state.js` | `readd(historyId, singer)`: copia vídeo e letra, novo id, entra no fim da fila |
| `src/server.js` | evento `queue:readd`; só busca letra se o item não tiver |
| `public/index.html`, `phone.*` | seção "Já tocaram" na aba Fila com botão ↻ |
| `public/tv.*` | botão ↻ nos itens do histórico do painel (só com o mouse ativo) |
