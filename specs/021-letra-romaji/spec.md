# Especificação: Letra japonesa e coreana em alfabeto ocidental

**Branch**: `claude/project-thread-nckb0g` · **Status**: Em validação · **Criada em**: 2026-12-30
**Depende de**: [005](../005-aparencia-letra/spec.md), [015](../015-letra-pintada/spec.md), [018](../018-busca-letra-versao/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Cantar em japonês sem ler japonês (Prioridade: P1)
Quem não lê kanji, hiragana e katakana acompanha a letra em alfabeto ocidental.

**Teste independente**: colocar na fila um clipe japonês com letra no LRCLIB.
**Critérios de aceite**:
1. **Dado** uma música com letra em japonês, **quando** ela toca, **então** a TV mostra a letra em romaji, com o original pequeno em cima da linha cantada.
2. **Dado** uma letra com tempo por trecho, **quando** ela é convertida, **então** a pintura segue os mesmos tempos, na linha convertida e no original pequeno, que são pintados juntos.
3. **Dado** uma letra convertida, **quando** desligo "Letra japonesa em romaji" no celular, **então** a TV volta a mostrar só o japonês.

### História 2: Achar a letra de clipes japoneses e coreanos (Prioridade: P1)
**Critérios de aceite**:
1. **Dado** o vídeo "YOASOBI「アイドル」 Official Music Video", **quando** ele entra na fila, **então** a busca entende artista "YOASOBI" e música "アイドル".
2. **Dado** o vídeo "SHINee 샤이니 'Ring Ding Dong' MV", **quando** ele entra na fila, **então** a busca entende a música "Ring Ding Dong" e procura também só com "SHINee".

### História 3: Cantar em coreano sem ler hangul (Prioridade: P1)
**Critérios de aceite**:
1. **Dado** uma música com letra em coreano, **quando** ela toca, **então** a TV mostra a letra em alfabeto ocidental, com o hangul pequeno em cima da linha cantada, e o celular tem o botão para voltar ao original.
2. **Dado** uma palavra em que as sílabas mudam de som juntas, **quando** ela é convertida, **então** a escrita segue o som: 좋아 vira "joa".

### Casos de borda
- Trechos em inglês ficam como estão. Japonês solto numa letra coreana também.
- Frase japonesa marcada como um trecho só: a pintura vai até o fim da linha, em ritmo constante. O arquivo não traz o tempo de cada palavra.
- Letra em chinês não é convertida: só vale como japonês se 30% das linhas com ideogramas tiverem kana.
- Letra sem tempo também é convertida, mas sem o original pequeno.
- Se a conversão falhar, a letra aparece em japonês, como antes.
- Kanji que o dicionário não conhece fica no original.
- Letras japonesas já guardadas na fila são convertidas ao abrir o app; as do histórico, ao cantar de novo.

## Requisitos
- **RF-001**: O sistema DEVE converter a letra japonesa ou coreana no próprio computador, sem internet.
- **RF-002**: O tempo de cada trecho DEVE ser mantido, nos dois sentidos.
- **RF-003**: A conversão NÃO DEVE travar a fila nem os controles.
- **RF-004**: O romaji DEVE vir ligado; a escolha vale para todas as músicas e é lembrada.
- **RF-005**: O botão só DEVE aparecer quando a música atual tem letra convertida.
- **RF-006**: A busca DEVE entender o nome da música entre 「」 e 『』 e, sem traço no título, entre aspas.
- **RF-007**: O coreano DEVE seguir a romanização revisada, com as mudanças de som entre sílabas.

## Critérios de sucesso
- **CS-001**: Nenhum trecho some, se sobrepõe ou muda de tempo na conversão.
- **CS-002**: Até 7% das palavras com kanji diferentes de uma letra escrita por pessoas.

## Fora de escopo
- Converter a legenda do YouTube, que o player desenha. Preferir letra já publicada em romaji: ela viria sem o original pequeno e só existia para 5 de 50 músicas. Corrigir leituras à mão. Chinês.
