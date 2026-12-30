# Plano de implementação: Banda com coro e modelos de separação

**Branch**: `claude/project-thread-ywtqvz` · **Spec**: [spec.md](./spec.md)

## Resumo
O campo `separate` (sim ou não) vira `sound` (três valores). Uma tabela pura diz qual modelo atende cada som em cada computador, e o cache passa a ter uma chave por vídeo e som.

## O que foi medido
MacBook Pro M4, 24 GB, macOS 15.6, uma rodada por música, sem a conversão final para OGG:

| Modelo | Choram as Rosas (3:58) | Lose Control ao vivo (3:29) | Pico de memória |
|---|---|---|---|
| Rápido | 35 s | 29 s | 7,5 GB |
| Detalhado (MelBand) | 1 min 57 s | 1 min 40 s | 3,6 GB |
| Com coro, como a biblioteca faz | 1 min 56 s | 1 min 41 s | 4,7 GB |
| Com coro, sem sobreposição | 59 s | 55 s | 4,7 GB |
| **Com coro, 1 s de sobreposição** | **1 min 04 s** | **58 s** | 4,7 GB |
| BS-Roformer | 4 min 44 s | 3 min 56 s | 3,4 GB |

Sem sobreposição, a banda teve 16 saltos fortes nas emendas. Com 1 s, nenhum.

## Decisões
- **Rápido no lugar do MelBand no Mac**: o Murillo comparou os quatro e não sentiu muita diferença entre os que tiram todas as vozes.
- **BS-Roformer continua o padrão fora do Mac** até o teste no Windows. Trocar depois é mudar uma linha da tabela.
- **Sobreposição de 1 s**: a biblioteca só aceita números inteiros para `overlap`, então `scripts/separar.py` troca uma função interna dela. Por isso a versão fica fixa em `audio-separator==0.49.1`, a do teste. A 0.49.2 mudou o nome da função da janela, e o script aceita as duas. Os scripts do teste estão em `data/diagnostico/modelos-separacao`, no clone do Mac do Murillo.
- **Chave do cache**: `data/stems/<id>/` continua sendo só a banda, para aproveitar o que já existe. Com coro fica em `data/stems/<id>~coro/`.
- **Placa de vídeo**: quem sabe é o PyTorch. `separar.py --dispositivo` responde `cuda`, `mps` ou `cpu` uma vez, ao iniciar.
- **Escolhas da festa**: `data/separacao.json` guarda `band` (`fast` ou `detailed`) e `choir` (`true` ou `false`). Sem o arquivo, vale o padrão. A tela é a spec 024.
- **Biblioteca antiga**: se a instalada não aceitar a emenda, `--dispositivo` responde sem `coro` e a opção não aparece.
- **Voz com coro**: `vocals.ogg` tem só a voz principal, que é a que importa para a voz guia e para a letra pintada.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | A separação continua no computador da festa |
| II. Multiplataforma | ✔ | Recurso opcional. Sem ele, só existe a música original |
| III. Zero atrito | ✔ | Uma opção a mais no mesmo painel, com a última escolha lembrada |
| IV. TV vista de longe | ✔ | Muda só o texto da etiqueta de som |
| V. Plataformas | ✔ | Mesmo uso local do áudio da fila |
| VII. Testável e simples | ✔ | `src/stem-models.js` com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/stem-models.js` (novo) | Tabela de modelos, padrão por computador, média dos tempos |
| `src/state.js` | `sound` no lugar de `separate`, leitura do estado antigo |
| `src/stems-plan.js`, `src/stems.js` | Chave por vídeo e som, modelo por tarefa, tempo gravado em `meta.json` |
| `src/word-timing.js`, `src/audio-source.js` | Aceitar `sound` |
| `src/server.js` | `queue:add`, `queue:readd`, `queue:audio` e `/stems` com o som |
| `scripts/separar.py` | Modelo e sobreposição por parâmetro, `--dispositivo` |
| `scripts/instalar-separacao.js` | Versão fixa do `audio-separator` |
| `public/*` | Três opções, textos da fila e etiqueta "Banda com coro" |

## Fases
1. Dados e cache. 2. Modelos e script. 3. Celular e TV. 4. Teste no Windows e padrão final.

## Riscos
- Uma atualização do `audio-separator` pode quebrar a troca da função interna. A versão fixa evita, e um teste confere se a função existe.
- Duas versões da mesma música ocupam o dobro no cache. O limite de espaço continua valendo.
- Foram só 2 músicas no teste. Em dueto, parte da segunda voz pode ficar na banda com coro.
