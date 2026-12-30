# Especificação: Barra de progresso, avançar e voltar

**Branch**: `claude/project-thread-7mpb2a` · **Status**: Em andamento · **Criada em**: 2026-12-23
**Depende de**: [001](../001-karaoke-mvp/spec.md), [007](../007-separar-voz/spec.md), [009](../009-alterar-tom/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Ir para o momento exato (Prioridade: P1)
Quem está no celular ou no computador da TV vê em que ponto a música está e arrasta uma barra, como a do YouTube, para o momento que quer.

**Por que essa prioridade**: é o pedido; hoje só dá para recomeçar ou pular.
**Teste independente**: arrastar a barra no celular até 2:00 e ver vídeo, letra e som seguirem de 2:00 na TV.
**Critérios de aceite**:
1. **Dado** uma música tocando, **quando** abro o celular, **então** vejo o tempo atual, a duração e a barra andando.
2. **Dado** uma música tocando, **quando** arrasto a barra e solto, **então** a TV vai para esse ponto; durante o arraste, vejo o tempo de destino e a barra não foge do dedo.
3. **Dado** uma música pausada, **quando** mudo o ponto, **então** ela continua pausada no ponto novo.
4. **Dado** uma música com voz e banda separadas, em qualquer tom, **quando** mudo o ponto, **então** voz e banda seguem em sincronia com o vídeo, sem voltar o áudio original no meio.

### História 2: Voltar ou avançar 10 segundos (Prioridade: P1)
1. **Dado** uma música tocando, **quando** toco em **−10s** ou **+10s**, **então** ela anda 10 segundos a partir do ponto atual.
2. **Dado** três toques rápidos em **+10s**, **então** ela avança 30 segundos.

### História 3: Os mesmos controles na TV (Prioridade: P1)
1. **Dado** uma música na TV, **quando** mexo o mouse, **então** aparece embaixo uma barra com recomeçar, −10s, pausar, +10s, pular e o progresso; ela some 1 segundo depois que o mouse para (eram 3 até a spec 012).
2. **Dado** que alguém mudou o ponto, pausou ou continuou pelo celular, **então** a TV mostra a barra por 3 segundos.
3. **Dado** um teclado, **então** ← e → andam 10 segundos, Espaço pausa ou continua e Home recomeça.

### Casos de borda
- Contagem da próxima música, espera da separação ou TV fechada: a barra e os botões de 10 segundos ficam desligados.
- Voltar antes do início vai para 0:00. Avançar além do fim vai para 1 segundo antes do fim, e a próxima música entra normalmente.
- A música troca enquanto alguém arrasta: o pedido antigo é ignorado.
- Pular pela TV pede um segundo clique, para não perder a música por engano.

## Requisitos

### Funcionais
- **RF-001**: A TV principal informa a duração junto com o andamento, a cada segundo; o servidor repassa aos celulares em `player:position`, sem reenviar o estado inteiro.
- **RF-002**: `player:seek { id, to }` (ponto absoluto) ou `{ id, delta }` (soma) muda o ponto em todas as TVs. É recusado se `id` não for a música atual ou se a TV ainda não a estiver tocando.
- **RF-003**: O servidor guarda o ponto novo na hora, para que toques seguidos se somem.
- **RF-004**: Depois de mudar o ponto, a TV não informa o tempo antigo enquanto o vídeo não chega ao novo.
- **RF-005**: Com faixas separadas, o áudio do YouTube continua mudo durante a mudança de ponto.
- **RF-006**: O controle na TV é opcional: nada fica fixo sobre o vídeo e a letra embaixo sobe para não ser coberta.
- **RF-007**: A tela "Próxima música" conta 3 segundos (antes, 5; voltou a 5 na [019](../019-tela-tv-discreta/spec.md)), e o tempo estimado da fila usa o mesmo valor. A espera da separação de voz continua como antes.

### Entidades-chave
- **Player**: ganha `duration` (segundos; 0 enquanto a TV não toca a música).

## Critérios de sucesso
- **CS-001**: Qualquer mudança de ponto custa 1 toque ou 1 arraste.
- **CS-002**: Depois da mudança, voz e banda ficam a menos de 150 ms do vídeo em até 1 segundo de reprodução.

## Fora de escopo
- Miniaturas do vídeo na barra. Velocidade de reprodução. Marcar trechos ou repetir em laço. Restringir quem pode mudar o ponto.
