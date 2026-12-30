# Plano de implementação: Letra japonesa e coreana em alfabeto ocidental

**Branch**: `claude/project-thread-nckb0g` · **Spec**: [spec.md](./spec.md)

## Resumo
```
letra do LRCLIB → é japonesa? → thread: kuromoji separa as palavras e dá a leitura → regras → romaji + mapa de posições → TV
```

## Contexto técnico
- **kuromoji 0.1.2** (Apache-2.0, JavaScript puro, dicionário IPADIC de 18 MB). A última versão é de 2018. O pacote traz 23 MB de testes, que ficam fora do instalador.
- **Thread separada**: o dicionário ocupa cerca de 350 MB e leva meio segundo para abrir. A thread termina após 30 s sem uso e devolve a memória.
- **Mapa por linha** (`original.map`): liga cada palavra do original à posição no romaji. Leva os tempos do japonês para o romaji e de volta.
- O ajuste pela voz (spec 015) só entende a-z, então ignorava japonês. Com o romaji ele recebe as palavras; ainda não testado com áudio real.

## Avaliação (2026-12-30)
Comparação com letras em romaji escritas por pessoas, em 14 músicas não usadas para criar as regras (cerca de 1.190 palavras com kanji), feita com o protótipo:

| Conversor | Palavras diferentes | Com regras | Dicionário |
|---|---|---|---|
| kuromoji | 7,9% | 6,5% | 18 MB |
| Lindera com UniDic | 5,7% | 4,8% | 52 MB |

Parte das diferenças é erro da letra humana; numa conferência manual, 4,4% eram erros de leitura do kuromoji. Depois dela, algumas leituras dessas músicas também viraram regra.

- **Tempo**: 908 linhas de 20 letras, 1.507 trechos: nenhum vazio, sobreposto ou diferente ao voltar para o japonês.
- **Busca**: com 「」 e 『』, 31 de 50 músicas recebem letra (antes, 22), e nenhuma deixou de receber.

### Pintura
O LRCLIB divide os trechos pelos espaços, então uma frase japonesa costuma ser um trecho só. O limite de 2 s do último trecho (spec 015) fazia a pintura terminar antes do canto. Agora o limite cresce com o tamanho do trecho (0,8 s por sílaba) e vale o fim da linha do arquivo.

- **Fim da linha**: em 79 letras japonesas e coreanas (4.110 linhas), as pintadas mais de 0,5 s antes do fim foram de 763 (só as com último trecho acima de 2,5 s) para 52.
- **Ritmo constante**: em 37 letras com tempo palavra por palavra (36 coreanas e 1 em romaji), juntei cada linha num trecho só e comparei com o tempo real. O erro mediano foi de 0,38 s para 0,18 s, e os acima de 1 s, de 23% para 2%. Contar sílabas em vez de letras não melhorou.

### Coreano
O hangul diz o som, então a conversão não usa dicionário nem a thread.

- **Escrita**: em 7 músicas (214 linhas), 7,2% das letras diferem de versões escritas por pessoas. As diferenças que li são quase todas de estilo, como "joatda" e "johassda".
- **Busca**: em 40 vídeos, as músicas com letra foram de 11 para 23, e nenhuma deixou de receber. Muitos dos outros eram vídeos de dança ou ao vivo, com outra duração.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Conversão sem internet |
| II. Multiplataforma | ✔ | JavaScript puro |
| III. Zero atrito | ✔ | Converte sozinho |
| IV. TV vista de longe | ✔ | Romaji no tamanho da letra atual |
| V. Plataformas | ✔ | A letra convertida só aparece nas telas da festa |
| VII. Testável e simples | ✔ | `src/romaji.js` puro, com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/romaji.js` | Kana para romaji, regras de leitura, espaços e mapa |
| `src/hangul.js` | Coreano: sílabas e mudanças de som |
| `src/romaji-worker.js`, `src/romaji-service.js` | Conversão na thread, com limite de tempo |
| `src/lyrics-paint.js` | Leva os tempos de uma escrita para a outra |
| `src/word-timing.js`, `src/stems*.js` | Preservam o original e refazem o ajuste pela voz com o romaji |
| `src/song-info.js` | Títulos japoneses e coreanos |
| `src/lyrics-style.js`, `src/server.js`, `public/*` | Opção, conversão na busca e telas |
| `scripts/empacotar.js` | Tira os testes do kuromoji do instalador |

## Riscos
- Leituras escolhidas pelo compositor (理由 cantado "wake", 宇宙 cantado "sora") saem erradas. O original pequeno ajuda quem lê japonês.
