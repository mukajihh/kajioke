# Plano de implementação: Letra pintada palavra por palavra

**Branch**: `claude/project-thread-fhpzu4` · **Spec**: [spec.md](./spec.md)

## Resumo
```
LRCLIB (lyricsfile com words) ───────────────→ lyrics.synced[].words → TV pinta a linha
separação pronta → scripts/palavras.py (voz + letra → MMS_FA) → palavras.json ┘
```

## Contexto técnico
- **LRCLIB**: a API indica `hasWordSync` e devolve o `lyricsfile` (YAML) com as palavras. Leitura com o pacote `yaml` (JavaScript puro, sem dependências). O arquivo divide e marca as linhas de outro jeito que o LRC (medido em 4 músicas), então as linhas vêm dele; do LRC ficam só as pausas. Exige palavras em 80% das linhas.
- **Alinhamento forçado com MMS_FA** (torchaudio, já instalado com a separação). Primeiro, a letra inteira contra a música inteira, para achar o atraso; depois, cada linha no seu trecho.
- **Modelo**: 1,2 GB, baixado uma vez para `.separador/models/mms_fa/`, em segundo plano. Licença **CC-BY-NC 4.0** (uso não comercial); não é distribuído com o app.
- **Pintura**: cópia amarela da linha, cortada com `clip-path` até a palavra atual. O corte é calculado do tempo do vídeo a cada quadro, então pausa, −10s/+10s e atraso não precisam de tratamento próprio.
- **Estado**: o tempo das palavras vai só para a TV e só da música atual.
- **Opção**: `player.lyricsStyle.byWord` (padrão `true`), pelo evento `lyrics:style`. Desligada, a TV põe a classe `ly-whole-line` no `body`; as linhas não são remontadas.

## Avaliação com 13 músicas (RTX 4080: cerca de 5 s por música, 1,7 GB de memória de vídeo)
| Música | Origem | Linhas pintadas | Linhas que concordam (voz) |
|---|---|---|---|
| Céu Azul | LRCLIB | 42 de 42 | 100% |
| Stay | LRCLIB | 34 de 34 | 94% |
| SWIM | LRCLIB | 60 de 60 | não separada |
| Tempo Perdido | LRCLIB | 37 de 37 | não separada |
| Billie Jean | LRCLIB | 53 de 54 | 57% |
| Mais Uma Vez | voz | 38 de 38 | 97% |
| When I Was Your Man | voz | 46 de 46 | 91% |
| O Descobridor dos Sete Mares | voz | 39 de 39 | 82% |
| The Lazy Song | voz | 48 de 48 | 79% |
| Everlong | voz | 35 de 35 | 66% |
| If Only | voz | 49 de 49 | 65% |
| Thriller (clipe curto) | nenhuma | linha inteira | 7% |
| Toxicity | nenhuma | linha inteira | não separada |

Voz contra LRCLIB, a até 0,4 s: Stay 65% e Céu Azul 72%; descontada a diferença mediana (0,24 a 0,29 s, LRCLIB adiantado), 90% e 81%. Estimando sem a voz e com o mesmo desconto: 59% e 64%.
O corte de 60% foi escolhido olhando estas mesmas músicas: amostra pequena, a rever com o uso.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | A voz é analisada no próprio computador |
| II. Multiplataforma | ✔ | Python só no recurso opcional; `yaml` é JavaScript puro |
| III. Zero atrito | ✔ | Nenhum toque a mais |
| IV. TV vista de longe | ✔ | Mesmo tamanho e contraste da letra |
| V. Plataformas | ✔ | Letras do LRCLIB; usa as faixas que já estão no cache |
| VII. Testável e simples | ✔ | `src/word-timing.js` e `src/lyrics-paint.js` puros, com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/word-timing.js` | Palavras do LRCLIB, entrada do alinhador, aplicação do resultado |
| `src/lyrics-paint.js` | Até onde a linha já foi cantada (também usado pela TV) |
| `src/lyrics.js` | Preferência e leitura do tempo por palavra |
| `scripts/palavras.py`, `src/stems*.js` | Alinhamento, modelo e cache |
| `src/state.js`, `src/server.js` | Aplica o resultado; estado enxuto para os celulares |
| `public/*` | Pintura na TV; "palavra por palavra" na troca de letra |

## Riscos
- O tempo do LRCLIB não é corrigido pelo vídeo: em Billie Jean ele parece de 1 a 2 s adiantado. O ajuste de atraso da letra resolve na hora.
- Voz muito processada ou coros: algumas palavras podem sair adiantadas ou atrasadas.
- Sem placa NVIDIA o alinhamento roda na CPU, mais devagar: 22 s em uma música de 4 min, contra 5 s com a placa.
