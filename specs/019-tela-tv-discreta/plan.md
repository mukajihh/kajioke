# Plano de implementação: Tela da TV mais discreta

**Branch**: `claude/project-thread-vlzvuk` · **Spec**: [spec.md](./spec.md)

## Resumo
A faixa de cima vira uma linha só. A etiqueta de áudio sai de uma função pura que recebe o que a TV está de fato tocando.

## Contexto técnico
- Todas as medidas da TV usam `--u`. O menu e a barra trocam `--u` por `--ui` (74%), sem reescrever cada medida.
- `stemsMuted` diz se o vídeo está mudo, ou seja, se o som vem das faixas: é a fonte da etiqueta.
- `PANEL_MODES` passa a começar por `hidden`, para o primeiro toque em F já mostrar a fila.
- Itens de karaokê ganham `showLyrics` próprio, que vale mais que o geral; os outros não têm o campo.
- O estado gravado com outro modo é ignorado ao iniciar.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Nada sai do computador |
| II. Multiplataforma | ✔ | Só CSS e JavaScript |
| III. Zero atrito | ✔ | Nada muda para quem canta |
| IV. TV vista de longe | ✔ | Letra menor, mas com alto contraste; a contagem, a espera e a letra não mudam |
| V. Plataformas | ✔ | O player oficial continua igual |
| VII. Testável e simples | ✔ | `src/audio-source.js` com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/audio-source.js` | Texto e tipo da etiqueta |
| `src/song-artist.js`, `src/title.js` | Confirma qual parte do título é o artista (LRCLIB) |
| `src/burned-lyrics.js` | Reconhece vídeo de karaokê |
| `public/shared.js`, `public/phone.js`, `public/index.html` | Letra ligada ou não na música atual, com o motivo |
| `src/queue-eta.js`, `src/state.js` | Contagem de 5 s e fila oculta ao iniciar |
| `public/tv.*` | Faixa única, etiqueta, menu e barra menores |

## Riscos
- Sem a cobertura, os cards de sugestão do YouTube e do canal podem aparecer no fim do vídeo: a API não permite desligá-los. Foi uma escolha do Murillo, para a letra não sumir. A [spec 020](../020-extensao-sem-cards/spec.md) oferece uma extensão opcional para escondê-los.
- QR code menor durante a música: quem estiver longe usa o da contagem ou o da espera.
- Vídeos com letra no topo extremo da imagem ainda podem encostar na faixa.
