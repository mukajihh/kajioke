# Especificação: Painel lateral da fila na TV

**Branch**: `002-tv-sidesheet` · **Status**: Implementada · **Criada em**: 2026-12-07
**Depende de**: [001-karaoke-mvp](../001-karaoke-mvp/spec.md)

## Contexto

Hoje a TV mostra só os 3 próximos itens num canto pequeno. Quem está na sala quer ver,
de longe e sem pegar o celular, a música atual e a fila inteira: quem canta depois,
qual música e quanto falta para a sua vez.

## Cenários de uso e testes

### História 1: Ver a fila na TV (Prioridade: P1)

Um painel lateral (sidesheet) no lado direito da TV mostra a música tocando agora e a
lista de próximas músicas, com posição, miniatura, título, cantor e tempo estimado até
cada uma começar.

**Teste independente**: com 4 músicas na fila, o painel mostra a atual em destaque e as
outras 3 em ordem, com o tempo estimado crescente.

**Critérios de aceite**:
1. **Dado** uma música tocando, **então** o painel mostra "Tocando agora" com título, cantor e uma barra de progresso.
2. **Dado** itens na fila, **então** o painel lista os próximos em ordem com posição, miniatura, título, cantor e "em ~X min".
3. **Dado** mais itens do que cabem na tela, **então** o painel mostra os que couberem e "+N músicas" no fim.
4. **Dado** a fila vazia, **então** o painel diz "Fila vazia, adicione pelo celular" com o QR code.
5. **Dado** que a fila muda (adição, remoção, reordenação), **então** o painel atualiza em até 1 s e destaca o item novo brevemente.

### História 2: O painel não atrapalha o karaokê (Prioridade: P1)

Por padrão (modo **automático**), o painel aparece quando a fila muda, na tela de "Próxima
música" e nos primeiros segundos de cada música, e some sozinho depois, para não cobrir o
vídeo e a letra enquanto se canta.

**Critérios de aceite**:
1. **Dado** o modo automático, **quando** alguém adiciona uma música, **então** o painel aparece por 10 s e some.
2. **Dado** o modo automático, **quando** uma música começa, **então** o painel fica visível nos primeiros 15 s.
3. **Dado** o painel visível, **então** a letra e o vídeo continuam legíveis (a letra se ajusta à área restante).

### História 3: Escolher como o painel aparece (Prioridade: P2)

Pelo celular ou pelo teclado da TV, alterna-se entre **automático**, **sempre visível** e **oculto**.

**Critérios de aceite**:
1. **Dado** o celular, **quando** alguém toca em "Fila na TV", **então** o modo alterna entre automático → sempre → oculto, e todos os aparelhos refletem o modo.
2. **Dado** o teclado da TV, **quando** alguém aperta **F**, **então** o modo alterna do mesmo jeito.
3. **Dado** um reinício do servidor, **então** o modo escolhido é mantido.

### Casos de borda
- Item sem duração conhecida (link colado): o tempo estimado considera 4 min.
- Duas TVs: ambas mostram o mesmo painel.
- Títulos muito longos: cortados em 2 linhas com reticências.

## Requisitos

### Funcionais
- **RF-001**: A TV DEVE ter um painel lateral com a música atual e a fila.
- **RF-002**: O painel DEVE mostrar o tempo estimado até cada item começar.
- **RF-003**: O painel DEVE ter três modos: `auto`, `pinned` (sempre) e `hidden` (oculto), sincronizados entre aparelhos e persistidos.
- **RF-004**: No modo `auto`, o painel DEVE aparecer em mudanças da fila, na transição e no início de cada música, e sumir sozinho.
- **RF-005**: Com o painel visível, a letra DEVE ocupar a área à esquerda do painel.
- **RF-006**: O painel DEVE substituir a lista de "próximos" do canto superior direito.
- **RF-007** *(adicionado em 2026-12-07)*: Com o painel fechado, a TV DEVE mostrar sempre, no canto superior direito, um cartão "A seguir" com o cantor e a música do próximo item (ou "Fila vazia"). Com o painel aberto, o próximo item é o primeiro da lista, destacado.
- **RF-008** *(adicionado em 2026-12-07)*: Na tela de espera (nada tocando, QR code grande), o painel lateral DEVE mostrar o histórico das últimas músicas tocadas (cantor, música, há quanto tempo), exceto no modo oculto ou sem histórico.
- **RF-009** *(adicionado em 2026-12-07)*: A tela de espera DEVE ter um ícone no canto superior esquerdo para entrar e sair da tela cheia.

### Entidades-chave
- **PlayerState.queuePanel**: `'auto' | 'pinned' | 'hidden'`, padrão `'auto'` (desde a [019](../019-tela-tv-discreta/spec.md), `'hidden'` a cada início).
- **Estimativa de espera** (derivada): para o item *i*, tempo restante da atual + soma das durações dos itens antes dele.

## Critérios de sucesso
- **CS-001**: A 3 m da TV de 50", é possível ler o cantor da próxima música.
- **CS-002**: No modo automático, o painel cobre o vídeo menos de 20% do tempo de uma música típica de 4 min.

## Fora de escopo
- Reordenar pela TV (continua só no celular).
