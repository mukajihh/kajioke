# Especificação: Aparência da letra e vídeo limpo

**Branch**: `005-aparencia-letra` · **Status**: Implementada · **Criada em**: 2026-12-07
**Depende de**: [001](../001-karaoke-mvp/spec.md), [002](../002-tv-sidesheet/spec.md)

## Contexto

Na TV, ao passar o mouse, o YouTube mostra título, canal e botões por cima do vídeo.
Cada ambiente (TV, distância do sofá, vídeo claro ou escuro) pede um tamanho e uma posição
de letra diferentes, e a legibilidade depende do contraste com o vídeo.

## História 1: Vídeo sem a interface do YouTube (P1)
1. **Dado** o vídeo tocando, **quando** o mouse passa sobre a TV, **então** o YouTube não mostra título, canal, botões nem sugestões; só os controles do karaokê.

## História 2: Ajustar a letra pela TV ou pelo celular (P1)
Controles disponíveis na TV (barra que aparece ao mexer o mouse e atalhos de teclado) e no celular:
1. **Fonte**: diminuir/aumentar (de 60% a 180%, passo 10%).
2. **Sombra**: ligar/desligar uma faixa escura atrás das linhas da letra.
3. **Posição**: letra embaixo ou centralizada verticalmente.
- **Dado** um ajuste em qualquer aparelho, **então** a TV aplica na hora e todos os aparelhos mostram o valor atual.
- **Dado** um reinício do servidor, **então** os ajustes são mantidos.
- Atalhos na TV: `+`/`−` fonte, `S` sombra, `P` posição (e `F` painel, da spec 002).

## História 3: Escurecimento do vídeo acompanha a posição (P1)
1. **Dado** letra centralizada, **então** um degradê leve escurece o centro do vídeo e clareia para cima e para baixo.
2. **Dado** letra embaixo, **então** o degradê escurece a parte de baixo e some completamente até a metade da tela.
3. **Dado** a letra oculta ou ausente, **então** não há escurecimento.

## Requisitos
- **RF-001**: Uma camada transparente sobre o player DEVE impedir que o mouse chegue ao iframe do YouTube.
- **RF-002**: `player.lyricsStyle = { size: number (0,6–1,8), shadow: boolean, position: 'bottom' | 'center' }`, padrão `{ 1, false, 'bottom' }`, persistido.
- **RF-003**: Evento `lyrics:style` com `{ size?: delta, shadow?: 'toggle', position?: 'bottom'|'center'|'toggle' }`, validado no servidor.
- **RF-004**: A barra de controle da TV DEVE aparecer ao mexer o mouse e sumir após 1 s parado, junto com o cursor (eram 3 s até a spec 012).

### Ajustes após o primeiro uso (2026-12-07)
- **RF-005**: A barra de controle da TV DEVE surgir do topo da tela, para nunca cobrir a letra.
- **RF-006**: A troca de frase DEVE ser uma rolagem contínua (≈0,45 s): as linhas ficam num trilho e deslizam para cima, mudando tamanho e opacidade, sem trocar o texto no meio da animação (não pisca); respeita `prefers-reduced-motion`. *(revisado 2026-12-07)*
- **RF-007**: A linha que já passou DEVE ter cerca de 70% do tamanho que tinha (3,6vh → 2,5vh) e ficar mais clara.
- **RF-008**: A sombra atrás da letra DEVE ter cantos pouco arredondados e ser mais opaca (≈82%), com pouco espaço interno e uma margem entre as caixas de cada linha.
- **RF-009**: Com a letra no centro, o escurecimento do vídeo DEVE ser mais forte (≈82% no meio).

- **RF-010** *(2026-12-07)*: O player DEVE desligar as legendas do YouTube (`cc_load_policy: 0` e descarregar o módulo de legendas a cada vídeo), já que a letra do karaokê aparece por cima.
- **RF-011** *(2026-12-07)*: Nos últimos 20 s do vídeo (ou no último quarto, se o vídeo for curto) e ao terminar, a TV DEVE cobrir o vídeo com o fundo dela, para não exibir as telas finais e os cards de sugestão do YouTube (a API não permite desligá-los). O áudio e a letra continuam. *Retirado na [019](../019-tela-tv-discreta/spec.md): o vídeo aparece até o fim.*
- **RF-012** *(2026-12-07)*: O selo "Agora: 🎤 cantor" no canto DEVE ser discreto (fundo escuro translúcido, fonte ≈1,7vh), menor que o cartão "A seguir" e a fila.

## Fora de escopo
- Escolha de cores/fontes da letra.
