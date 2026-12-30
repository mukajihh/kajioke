# Plano de implementação: Busca de letra por versão e legenda do YouTube

**Branch**: `claude/project-thread-lrysvi` · **Spec**: [spec.md](./spec.md)

## Resumo
```
título + canal → parseSong → lyricsQueries (específica → genérica) → LRCLIB → mesma música e ±1 s → letra
                                                                             └ nada → legenda do YouTube, se houver
```

## Contexto técnico
- **LRCLIB**: `/api/search?q=` exige todas as palavras em nome, artista ou disco; por isso "&" e "e" saem da consulta. No máximo 6 buscas por música; na maioria dos testes, 1 a 3.
- **Quais legendas existem**: `getBasicInfo` do youtubei.js com o cliente `ANDROID` (os da web respondem "atualize a página" sem o player). Só a lista é lida. Se falhar, a TV descobre pelo `tracklist` do player, que não informa as automáticas.
- **Exibir a legenda**: o próprio player oficial, com `loadModule('captions')` e `setOption('captions', 'track' | 'fontSize')`. Essas opções não são garantidas pela documentação do YouTube.
- A posição da legenda não tem opção na API do player. Centralizar e subir (12% da altura) é feito pela extensão opcional da spec 020, que alcança o player por dentro. Sem ela, a legenda fica onde o YouTube põe.
- Ao ligar a legenda, o YouTube mostra por alguns segundos um aviso com o idioma. Não dá para desligar.
- Com a legenda ligada, a cobertura dos últimos 20 s não aparece, porque esconderia os últimos versos.

## Avaliação com vídeos reais (2026-12-30)
Busca pelo próprio app, em 17 pesquisas. Exemplos:

| Vídeo | Duração | Letra |
|---|---|---|
| Pode Chorar, DVD Ao Vivo em Goiânia | 204 s | "Pode Chorar (Ao Vivo Em Goiânia / 2007)", 204 s |
| Oceano, Ao Vivo no Montreux Jazz Festival 1997 | 238 s | mesma gravação, 237 s |
| Tempo Perdido (Ao Vivo) | 251 s | mesma gravação, 251 s |
| Evidências, DVD 50 Anos no Radio City | 458 s | não encontrada |
| Yellow, karaokê do Sing King | 281 s | não encontrada |

No player real, o pedido da legenda automática (inglês) e o das manuais (inglês e japonês) foram feitos e respondidos.
O vídeo em si não tocou no ambiente de teste, que bloqueia o servidor de vídeo: falta ver a legenda correndo na TV.

### Sertanejo ao vivo, com tolerância de 1 s
20 artistas, 80 vídeos, incluindo gravações de fãs, medleys e trechos: 40 receberam letra. Outros 9 têm letra com 2 ou 3 s de diferença e ficam sem.

| Vídeo | Duração | Letra |
|---|---|---|
| Liberdade Provisória, DVD Ao Vivo no Ibirapuera | 183 s | "Liberdade Provisória - Live - Ibirapuera 2019", 183 s |
| Supera, Todos Os Cantos - Ao Vivo | 157 s | "Supera (Ao Vivo)", 157 s |
| Medo Bobo, Ao Vivo em Goiânia | 175 s | "Medo Bobo (Ao Vivo)", 174,9 s |
| Medo Bobo, Ao Vivo em Portugal (vídeo com 209 s) | 209 s | não encontrada; a mais próxima tem 204 s |
| Borboletas, Ao Vivo no Morumbis | 300 s | não encontrada |

O teste também levou a tratar "DVD" como gravação ao vivo, a ler "Artista - Música - Evento" e a recusar remix de mesma duração.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Só YouTube e LRCLIB |
| II. Multiplataforma | ✔ | Nenhuma dependência nova |
| III. Zero atrito | ✔ | A legenda entra sozinha |
| IV. TV vista de longe | ✔ | Legenda em tamanho grande, conforme o tamanho da letra |
| V. Plataformas | ✔ | Legenda exibida pelo player oficial, sem baixar o texto |
| VII. Testável e simples | ✔ | `src/song-info.js` e `src/captions.js` puros, com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/song-info.js` | Artista, música, versão, gravação e ordem das buscas |
| `src/lyrics.js` | Busca por níveis, duração e desempate |
| `src/captions.js` | Qual legenda usar e quando (também no navegador) |
| `src/karaoke.js`, `src/burned-lyrics.js` | Reconhecem vídeo sem voz e vídeo com a letra na imagem (o segundo é o mesmo da spec 019) |
| `src/youtube.js`, `src/state.js`, `src/server.js` | Legendas e duração do vídeo; escolha guardada na música |
| `public/*` | Legenda no player e nos controles |

## Riscos
- Clipes com introdução ou cena extra passam a ficar sem letra: é o efeito esperado da regra de duração.
- O YouTube pode mudar as opções de legenda do player ou a consulta. Nesse caso a música fica sem legenda, sem erro.
