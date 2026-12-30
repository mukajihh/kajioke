# Plano de implementação: Banda com coro e modelos de separação

**Branch**: `claude/project-thread-ywtqvz` · **Spec**: [spec.md](./spec.md)

## Resumo
Uma tabela pura diz qual modelo usar em cada computador, conforme a escolha da festa. A fila, o celular e a TV continuam com duas opções de som.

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
- **Uma escolha para a festa**: a primeira versão deixava cada pessoa pedir o coro. O Murillo preferiu esconder isso de quem usa e deixar só no admin.
- **Cache**: continua uma pasta por vídeo, e `meta.json` diz o modelo. Entre Rápido e Detalhado, as faixas valem uma pela outra. Ao entrar no coro ou sair dele, a música é refeita. Guardar as duas versões dobraria o espaço sem necessidade.
- **Placa de vídeo**: quem sabe é o PyTorch. `separar.py --dispositivo` responde `cuda`, `mps` ou `cpu` uma vez, ao iniciar.
- **Onde fica a escolha**: `model` (`fast`, `detailed` ou `choir`) em `data/config.json`, trocado na tela de admin (spec 024). Sem escolha, vale o padrão.
- **Medido num Mac M4**, músicas de cerca de 4 min, sem downloads: Rápido 48 s e 39 s; Detalhado 2 min; Com coro 1 min 10 s e 1 min 02 s. O Rápido passou 3 s da meta do CS-001 em uma das duas músicas. Nenhuma emenda com salto.
- **Biblioteca antiga**: se a instalada não aceitar a emenda, `--dispositivo` responde sem `coro` e vale o padrão do computador.
- **Voz com coro**: `vocals.ogg` tem só a voz principal, que é a que importa para a voz guia e para a letra pintada.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | A separação continua no computador da festa |
| II. Multiplataforma | ✔ | Recurso opcional. Sem ele, só existe a música original |
| III. Zero atrito | ✔ | Nada novo para quem usa o celular |
| IV. TV vista de longe | ✔ | Sem mudança |
| V. Plataformas | ✔ | Mesmo uso local do áudio da fila |
| VII. Testável e simples | ✔ | `src/stem-models.js` com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/stem-models.js` (novo) | Tabela de modelos, padrão por computador, média dos tempos |
| `src/stems.js` | Modelo da festa, volta em caso de falha, tempo e modelo em `meta.json` |
| `src/server.js` | Faixas sem cache fixo no navegador, porque podem mudar com o modelo |
| `scripts/separar.py` | Modelo e sobreposição por parâmetro, `--dispositivo` |
| `scripts/instalar-separacao.js` | Versão fixa do `audio-separator` |
| `public/phone.js` | Tempo de preparo em "Só a banda" |

## Fases
1. Dados e cache. 2. Modelos e script. 3. Tempo no celular. 4. Teste no Windows e padrão final.

## Riscos
- Uma atualização do `audio-separator` pode quebrar a troca da função interna. A versão fixa evita, e um teste confere se a função existe.
- Quem alterna muito entre o coro e os outros espera a música ser refeita.
- Foram só 2 músicas no teste. Em dueto, parte da segunda voz pode ficar na banda com coro.
