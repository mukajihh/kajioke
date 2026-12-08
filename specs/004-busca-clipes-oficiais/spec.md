# Especificação: Busca prioriza clipes oficiais

**Branch**: `004-busca-clipes-oficiais` · **Status**: Implementada · **Criada em**: 2026-12-07
**Depende de**: [001-karaoke-mvp](../001-karaoke-mvp/spec.md) · **Altera**: RF-003 da spec 001

## Contexto

Na spec 001, a busca acrescentava "karaoke" ao termo e mostrava só versões karaokê.
O dono da festa prefere cantar sobre o **clipe oficial** da música, com a letra sincronizada
do LRCLIB por cima. Versões karaokê continuam úteis, mas só quando não há outra opção.

## Cenários de uso e testes

### História 1: Clipe oficial aparece primeiro (Prioridade: P1)

Quem busca "evidencias" no celular vê primeiro os clipes oficiais da música, depois outros
vídeos da música (ao vivo, áudio, lyric video) e, por último, as versões karaokê.

**Por que essa prioridade**: é o pedido direto do usuário; muda a experiência de toda busca.
**Teste independente**: buscar uma música conhecida e conferir a ordem dos grupos.
**Critérios de aceite**:
1. **Dado** uma busca sem a opção "Só karaokê", **quando** os resultados chegam, **então** vêm primeiro os vídeos oficiais (canal "- Topic", VEVO, artista verificado ou título com "official/oficial/clipe"), depois os demais e por último os de karaokê.
2. **Dado** que não há clipe oficial, **então** os demais vídeos e as versões karaokê aparecem normalmente.
3. **Dado** a opção "Só karaokê" marcada, **então** a busca se comporta como antes (só versões karaokê).
4. **Dado** cada resultado, **então** o celular mostra uma etiqueta "Oficial" ou "Karaokê" quando for o caso.

### Casos de borda
- O termo já contém "karaoke": a busca mistura do mesmo jeito; a ordem continua valendo.
- Um mesmo vídeo vem nas duas buscas: aparece uma vez só.
- A busca de karaokê falha mas a principal funciona (ou o contrário): mostra o que veio.
- Título com "official" de canal de karaokê (ex.: "Karaoke Official"): conta como karaokê.

## Requisitos

### Funcionais
- **RF-001**: Sem "Só karaokê", o sistema DEVE buscar o termo puro e o termo + "karaoke" e juntar os resultados sem duplicar.
- **RF-002**: O sistema DEVE classificar cada vídeo como `oficial`, `outro` ou `karaoke` e ordenar nessa ordem, mantendo a ordem de relevância do YouTube dentro de cada grupo.
- **RF-003**: A opção "Só karaokê" DEVE vir desmarcada por padrão.
- **RF-004**: Cada resultado DEVE trazer o campo `kind` com a classificação.

### Entidades-chave
- **Video** (spec 001) ganha `kind: 'oficial' | 'outro' | 'karaoke'`.

## Critérios de sucesso
- **CS-001**: Para músicas populares, o primeiro resultado é o clipe oficial.

## Fora de escopo
- Ocultar vídeos que não são de música (reacts, aulas): a ordem do YouTube já empurra esses para baixo.
