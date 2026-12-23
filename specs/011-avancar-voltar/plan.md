# Plano de implementação: Barra de progresso, avançar e voltar

**Branch**: `claude/project-thread-7mpb2a` · **Spec**: [spec.md](./spec.md)

## Resumo
```
celular/TV → player:seek {id, to|delta} → servidor calcula o ponto → player:command {seek, position} → TVs
TV principal → tv:progress {position, duration, status} → player:position → celulares
```

## Contexto técnico
- **Ponto calculado no servidor**: o celular manda "+10" e o servidor soma ao tempo mais recente (último aviso da TV mais o que passou desde então). As TVs recebem um ponto absoluto, então ficam iguais.
- **Tempo depois do `seekTo`**: a IFrame API devolve o tempo antigo por um instante. A TV usa o ponto pedido até o player chegar perto dele (limite de 4 s).
- **Faixas separadas (007/009)**: seguem o tempo do player. Três ajustes: não soltar o mudo do YouTube enquanto o `<audio>` busca o ponto novo, não pedir outra busca no meio de uma, e parar a faixa se o ponto passar do fim dela.
- **Barra**: `<input type="range">` nas duas telas, com o comportamento em `K.seekBar` (`shared.js`). Já funciona com toque, mouse e teclado.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Tudo na rede local |
| II. Multiplataforma | ✔ | Sem dependências novas |
| III. Zero atrito | ✔ | 1 toque ou 1 arraste |
| IV. TV vista de longe | ✔ | A barra aparece e some sozinha; nada obrigatório |
| V. Plataformas | ✔ | Usa `seekTo` do player oficial |
| VII. Testável e simples | ✔ | Cálculo em `src/playback.js`, com testes; sem build step |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/playback.js` | Lógica pura: tempo atual estimado e ponto de destino |
| `src/state.js` | `player.duration`, `progress`, `seek`, `restart` |
| `src/server.js` | `player:seek`, `player:position` |
| `public/shared.js` | `K.fmtTime`, `K.seekBar` |
| `public/tv.*` | Barra de reprodução, teclado, sincronia das faixas |
| `public/index.html`, `phone.*` | Barra e botões de 10 segundos |

## Riscos
- Ir para um trecho ainda não carregado depende da internet: o vídeo e as faixas esperam juntos.
- Uma TV secundária pode levar um tempo diferente para carregar o ponto novo; ela é só espelho.
