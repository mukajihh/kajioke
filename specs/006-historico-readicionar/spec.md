# Especificação: Histórico no celular e readicionar música

**Branch**: `006-historico-readicionar` · **Status**: Implementada · **Criada em**: 2026-12-07
**Depende de**: [001](../001-karaoke-mvp/spec.md), [002](../002-tv-sidesheet/spec.md) (RF-008)

## História 1: Ver o histórico no celular (P1)
Na aba **Fila** do celular, abaixo da fila, aparece "Já tocaram" com as últimas músicas
(cantor, música, há quanto tempo), da mais recente para a mais antiga.

## História 2: Readicionar uma música do histórico (P1)
Cada item do histórico tem o botão **↻ Cantar de novo**, no celular e no painel da TV
(visível ao mexer o mouse). A música volta para o fim da fila.
1. **Dado** um item do histórico, **quando** alguém toca em ↻ no celular, **então** a música entra no fim da fila com o nome de quem tocou (o nome salvo no aparelho; se não houver, o celular pede o nome no modal antes).
2. **Dado** um clique em ↻ na TV, **então** entra com o cantor original.
3. **Dado** que a letra já tinha sido encontrada, **então** ela é reaproveitada (sem nova busca).
4. **Dado** um id que não está mais no histórico, **então** o celular mostra um erro.

## Requisitos
- **RF-001**: Evento `queue:readd` `{ historyId, singer? }` → ack `{ ok, item }`.
- **RF-002**: O item novo recebe um id novo; vídeo e letra são copiados do histórico.

### Ajuste (2026-12-07)
- **RF-003**: O celular NÃO DEVE usar `prompt()`/`confirm()` nativos. Nome do cantor, pular música, remover da fila e música repetida usam um modal no estilo da página (cancelável com Esc/voltar, ação destrutiva em destaque).

## Fora de escopo
- Limpar o histórico; histórico com mais de 50 itens (limite existente).
