# Plano de implementação: Painel lateral da fila na TV

**Branch**: `002-tv-sidesheet` · **Spec**: [spec.md](./spec.md)

## Resumo

Novo elemento `<aside id="sheet">` em `tv.html`, renderizado a partir do `state` que a TV
já recebe. A visibilidade é calculada no cliente a partir do modo (`player.queuePanel`) e
de gatilhos locais (mudança na fila, início de música). O modo vive no `Store` e é alterado
pelo evento `queuePanel:cycle`. A estimativa de espera é uma função pura em `src/queue-eta.js`,
testada no Node e servida ao navegador como módulo estático.

## Contexto técnico
Sem novas dependências. Mesmo stack da spec 001.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✅ | Nada novo de rede |
| II. Multiplataforma | ✅ | Só CSS/JS |
| III. Zero atrito | ✅ | Um toque no celular alterna o modo |
| IV. TV de longe | ✅ | Fonte ≥ 2,4vh, cantor em destaque; sem interação obrigatória |
| V. Plataformas | ✅ | Player intacto |
| VI. Spec antes de código | ✅ | Este diretório |
| VII. Testável e simples | ✅ | ETA e ciclo de modo puros e testados |

## Mudanças
| Arquivo | Mudança |
|---|---|
| `src/queue-eta.js` | `etaList(state, now)`: segundos até cada item começar (UMD simples: Node + navegador) |
| `src/state.js` | `player.queuePanel` (padrão `auto`, persistido); `cyclePanel()` |
| `src/server.js` | evento `queuePanel:cycle`; serve `src/queue-eta.js` em `/queue-eta.js` |
| `public/tv.*` | painel lateral, modos, tecla F, letra se ajusta, remove lista do canto |
| `public/index.html`, `phone.js` | botão "Fila na TV: Automático/Sempre/Oculto" |
| `contracts` da 001 | adicionar evento `queuePanel:cycle` |

## Riscos
| Risco | Mitigação |
|---|---|
| Painel cobrir a letra | letra recebe `right: largura do painel` quando visível |
| Posição do vídeo defasada | TV usa o `getCurrentTime()` local para a atual |
