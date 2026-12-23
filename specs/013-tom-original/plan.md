# Plano de implementação: Mostrar o tom original da música

**Branch**: `claude/project-thread-eu01ry` · **Spec**: [spec.md](./spec.md)

## Resumo
```
separação pronta → scripts/tom.py (vocals.ogg + instrumental.ogg → rede ONNX) → meta.json.key
                 → stems.items[id].keys (["Lá menor", "Si♭ menor", …]) → menu Som do celular e da TV
```

## Contexto técnico
- **Modelo [S-KEY](https://github.com/deezer/skey)** (Deezer, ICASSP 2025, MIT), convertido para um único arquivo ONNX de 320 KB em `scripts/modelos/`. A conversão troca só a forma de calcular a normalização e a média; a maior diferença nas probabilidades foi de 3e-5 em 3 músicas.
- **Sem instalação nova**: `onnxruntime`, `scipy` e `soundfile` já vêm com o `audio-separator`.
- **Alternativas descartadas**: Essentia (AGPL e sem pacote para Windows no PyPI); usar o S-KEY direto (traz `nnAudio` e versões fixas do PyTorch); serviços de tom pela internet (contra o princípio I e dependem de acertar a gravação pelo título).

## Avaliação com 10 músicas do cache
| Música | Identificado | Confiança | Referência publicada |
|---|---|---|---|
| Thriller | Dó♯ menor | 74% | Dó♯ dórico (Wikipedia) ✔ |
| Billie Jean | Fá♯ menor | 85% | Fá♯ menor (Wikipedia) ✔ |
| Mais Uma Vez | Si♭ maior | 83% | Si♭ maior (Wikipedia) ✔ |
| NORMAL | Mi maior | 74% | Mi (Karaoke Version) ✔ |
| If Only | Ré maior | 85% | Ré (Cifra Club) ✔ |
| Stay | Lá menor | 65% | Dó maior (Wikipedia): relativos, mesmas notas |
| O Descobridor dos Sete Mares | Dó menor | 73% | Sol menor (Karaoke Version) ✘ |
| Céu Azul | Mi maior | 56% | não encontrada |
| Everlong | não mostra | 30% | Si menor no verso, Ré maior no refrão (Hooktheory) |
| Hooligan | não mostra | 26% | Mi (Karaoke Version) |

O corte de 50% foi escolhido olhando estas mesmas músicas: amostra pequena, a rever com o uso.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Nada sai do computador |
| II. Multiplataforma | ✔ | Python só no recurso opcional que já existe; sem ele nada muda |
| III. Zero atrito | ✔ | Nenhum toque a mais |
| IV. TV vista de longe | ✔ | Só no menu do mouse |
| V. Plataformas | ✔ | Usa as faixas que já estão no cache |
| VII. Testável e simples | ✔ | Nome e corte em `src/tone.js`, ordem em `src/stems-plan.js`, com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `scripts/tom.py`, `scripts/modelos/` | Identificação e modelo com as licenças |
| `src/tone.js`, `src/stems-plan.js` | `parseKey`, `keyNames`, `pickNextKey` |
| `src/stems.js` | Identifica depois de separar, guarda em `meta.json`, publica o nome |
| `public/*` | Tom original ao lado de "Tom" |

## Riscos
- Confundir tons vizinhos (relativo ou uma quinta de distância) mesmo com confiança alta: é informação de apoio, não muda o som.
