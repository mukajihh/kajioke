# Plano: Aparência da letra e vídeo limpo

**Spec**: [spec.md](./spec.md)

| Arquivo | Mudança |
|---|---|
| `src/lyrics-style.js` | `DEFAULT_STYLE`, `applyStyleChange(style, change)` puro (limites, toggle) |
| `src/state.js` | `player.lyricsStyle`, `updateLyricsStyle(change)`, migração ao carregar |
| `src/server.js` | evento `lyrics:style` |
| `public/tv.html/css/js` | `#player-shield` sobre o iframe; `#lyrics-dim` com degradê por posição; variáveis CSS `--ly-scale`; classes `ly-center`, `ly-shadow`; barra `#tv-controls` + atalhos |
| `public/index.html`, `phone.*` | linha "Aparência" no bloco Tocando agora |

Constituição: IV (TV de longe) reforçado; V (IFrame oficial intacto, apenas sem interação do mouse). Sem dependências novas.
