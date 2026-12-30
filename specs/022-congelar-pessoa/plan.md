# Plano de implementação: Congelar as músicas de uma pessoa

**Branch**: `claude/project-thread-ywtqvz` · **Spec**: [spec.md](./spec.md)

## Resumo
A fila continua sendo uma lista só. Uma segunda lista, `frozen`, diz quais nomes pular. Uma função pura escolhe o próximo item, e as telas usam a mesma função para filtrar e calcular o tempo.

## Contexto técnico
- `next()` e `advanceIfIdle()` usam `queue.shift()`. Os dois passam a tirar o item de `nextIndex(queue, frozen)`.
- `advanceIfIdle()` também precisa rodar ao descongelar, para a TV sair da espera.
- `etaList()` devolve `null` para itens congelados e não soma a duração deles. Celular e TV usam essa lista pelo índice, então cada uso precisa aceitar `null`.
- `queue:move` usa a posição na fila inteira. O celular mostra os congelados, então a posição continua valendo.
- A TV recebe o estado completo e filtra na tela, com a mesma função do servidor.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Só estado local |
| II. Multiplataforma | ✔ | JavaScript puro |
| III. Zero atrito | ✔ | 3 toques para congelar, 1 para voltar, sem cadastro |
| IV. TV vista de longe | ✔ | A TV mostra menos coisa |
| V. Plataformas | ✔ | Nada muda |
| VII. Testável e simples | ✔ | `src/freeze.js` com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/freeze.js` (novo) | `isFrozen`, `nextIndex`, `activeQueue`, `setFrozen`, limpeza de nomes sem música |
| `src/state.js` | `frozen` no estado, avanço da fila, gravação |
| `src/queue-eta.js` | Tempo de espera sem os congelados |
| `src/stems-plan.js` | `wantedVideoIds` põe os congelados no fim |
| `src/server.js` | Evento `singer:freeze { singer, frozen }` e rota de `/freeze.js` |
| `public/phone.js`, `public/index.html`, `public/phone.css` | Opção na música, aviso na Fila e na tela Cantar |
| `public/tv.js` | Fila, próxima pessoa e contagem sem os congelados |

## Fases
1. Lógica pura e testes. 2. Servidor. 3. Celular. 4. TV.

## Riscos
- Algum ponto da TV ou do celular usar `queue[0]` direto e mostrar a pessoa errada como próxima. Mitigação: procurar todos os usos e cobrir com teste.
- O [PR 163](https://github.com/mukajihh/kajioke/pull/163) mexe em `src/server.js` e `src/stems-plan.js`. É melhor começar depois que ele entrar.
