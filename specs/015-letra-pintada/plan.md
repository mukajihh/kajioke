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

## Avaliação com 9 músicas do cache (RTX 4080, menos de 2 s por música, 1,7 GB de memória de vídeo)
| Música | Linhas que concordam | Usa a voz? |
|---|---|---|
| Céu Azul | 100% | tem tempo no LRCLIB |
| Mais Uma Vez | 97% | sim |
| Stay | 94% | tem tempo no LRCLIB |
| O Descobridor dos Sete Mares | 82% | sim |
| The Lazy Song | 79% | sim |
| Everlong | 66% | sim |
| If Only | 65% | sim |
| Billie Jean | 41% | não (há versões com tempo no LRCLIB) |
| Thriller (clipe curto) | 8% | não: a letra é da versão longa |

Contra o tempo do LRCLIB, descontada a diferença mediana (0,24 a 0,29 s), ficaram a até 0,4 s: Stay 90% e Céu Azul 81% (estimando sem a voz: 59% e 64%).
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
- Voz muito processada ou coros: algumas palavras podem sair adiantadas ou atrasadas.
- Sem placa NVIDIA o alinhamento roda na CPU, mais devagar: 22 s em uma música de 4 min, contra 5 s com a placa.
