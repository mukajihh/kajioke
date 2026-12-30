# Especificação: Novo visual do celular e da TV

**Branch**: `claude/project-thread-smapvp` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [002](../002-tv-sidesheet/spec.md), [005](../005-aparencia-letra/spec.md), [006](../006-historico-readicionar/spec.md), [007](../007-separar-voz/spec.md), [009](../009-alterar-tom/spec.md), [010](../010-endereco-personalizado/spec.md), [011](../011-avancar-voltar/spec.md) · **Constituição**: 2.0.0
**Desenho aprovado**: [Karaokê Central: redesenho (Figma)](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/)

## Cenários de uso e testes

### História 1: Entrar na fila sem se perder (Prioridade: P1)
Quem chega na festa abre o celular, busca, toca em **+**, escolhe como quer ouvir e entra na fila, tudo num painel só.

**Por que essa prioridade**: é o caminho que todo mundo usa.
**Teste independente**: num celular novo, buscar uma música e entrar na fila sem abrir outra tela.
**Critérios de aceite**:
1. **Dado** resultados da busca, **quando** toco em **+**, **então** abre um painel com a música, a escolha "Só a banda" ou "Música original", quem canta e **Entrar na fila**.
2. **Dado** que ainda não disse meu nome, **então** o painel pede o nome ali mesmo e o guarda no aparelho.
3. **Dado** que a música já está na fila, **então** o painel avisa quem a colocou e o botão vira **Colocar mesmo assim**.
4. **Dado** o painel aberto, **então** vejo em quanto tempo vou cantar.
5. **Dado** um computador sem a separação de voz, **então** a escolha de som não aparece.

### História 2: Saber quando é a minha vez (Prioridade: P1)
1. **Dado** que tenho uma música na fila, **quando** abro **Cantar**, **então** vejo em quantos minutos canto e quantas pessoas faltam.
2. **Dado** que sou o próximo, **então** o cartão fica amarelo e diz para eu me preparar.
3. **Dado** a aba **Fila**, **então** cada música mostra, nessa ordem de destaque, o título, o artista, o preparo da banda, quanto falta e quem canta; a minha está destacada.

### História 3: Controlar a TV pelo celular (Prioridade: P1)
1. **Dado** uma música na TV, **então** uma barra roxa acima das abas mostra a música e quem canta, com pausar.
2. **Quando** toco na barra, **então** abre o Controle: tempo, Início, −10 s, Pausar, +10 s, Pular e as abas **Som**, **Letra** e **Tela**. O topo, com o botão de fechar, e as abas ficam parados: só o conteúdo da aba rola.
3. **Dado** que a TV espera a banda ficar pronta, **então** o Controle mostra o andamento e **Tocar a original agora**; só **Pular** continua ligado entre os botões.
4. **Quando** toco em **Pular**, **então** o celular confirma antes e diz quem é o próximo.

### História 4: Arrumar a fila (Prioridade: P2)
1. **Quando** arrasto uma música pelos pontinhos, **então** ela muda de lugar para todos.
2. **Quando** toco numa música, **então** posso cantar em seguida, trocar a letra, trocar o som ou tirar da fila. Em trocar a letra, a primeira linha é sempre a que está em uso.

### História 5: TV legível de longe (Prioridade: P1)
1. **Dado** a espera, **então** o convite, o QR code e o endereço dominam a tela, com quem já cantou ao lado.
2. **Dado** a próxima música, **então** o título da música ocupa a tela e se pinta de amarelo durante a contagem; abaixo vêm o artista e, menor, quem vai cantar.
3. **Dado** uma música tocando, **então** a TV mostra só o que está tocando (música, artista e quem canta, nessa ordem de destaque), a próxima pessoa com o QR code e a letra.
4. **Quando** mexo o mouse, **então** aparecem um menu no topo (Letra, Som, Fila, Tela cheia) e a barra de reprodução embaixo, com botões pequenos para sobrar espaço para a barra; a tecla de cada botão aparece ao parar o mouse sobre ele. Tudo some 1 segundo depois que o mouse para, a não ser que ele esteja sobre o menu ou a barra. A fila que abriu sozinha ("Quando mudar") sai junto; no modo "Sempre", fica.
5. **Dado** uma mudança feita pelo celular, **então** a TV mostra só o tempo e a barra por 3 segundos.

### Casos de borda
- Celular sem conexão: um aviso fica fixo no topo, a última fila continua visível e nada que dependa do karaokê é enviado.
- Lista maior que a tela: em **Cantar** e **Fila**, o cabeçalho, a busca, os filtros e as abas ficam parados e só a lista rola. Lista vazia: a mensagem fica no centro da área livre. Em **Cantar**, sem nada para mostrar, aparece "Procure uma música para cantar."
- Alinhamento no celular: tudo que encosta na lateral fica a 16 px da borda, a mesma medida do cartão roxo que abre o Controle.
- Título muito longo: quebra em até 2 linhas no celular e na TV, sem empurrar os botões; na contagem, a letra diminui para caber.
- Painel aberto com um toque: nenhum botão ganha o contorno amarelo, que é só para quem usa teclado.
- O vídeo não informa o artista: a contagem mostra só a música e quem canta.
- Duas pessoas com o mesmo nome: as duas veem as músicas como suas.
- Fila muda enquanto alguém arrasta: a lista só se redesenha depois de soltar.
- Navegador da TV fora de 16:9: nada some nem é cortado.
- Separação falhou: o Controle avisa e a música segue com o som original.

## Requisitos

### Funcionais
- **RF-001**: Celular e TV usam as mesmas cores, a mesma família de letra (Barlow) e os mesmos ícones, servidos pelo próprio karaokê, sem depender da internet.
- **RF-002**: Paleta: roxo `#5B1FD1`, roxo escuro `#4413A6`, fundo `#130A26`, superfície `#20123F`, elevado `#33205E`, linha `#7157B0`, amarelo `#FFE14D`, branco, suave `#C6B8EA`, vermelho `#FF6B6B`, verde `#4DE3A1`. Amarelo marca a ação principal, o que é meu e o andamento.
- **RF-003**: O título se pinta de amarelo conforme o andamento.
- **RF-004**: O celular calcula o tempo até cada música com a mesma regra da TV (`src/queue-eta.js`).
- **RF-005**: As músicas da pessoa são reconhecidas pelo nome salvo no aparelho, sem diferenciar maiúsculas e acentos.
- **RF-006**: `queuePanel:set { mode }` escolhe direto quando a fila aparece na TV: `auto`, `pinned` ou `hidden`. `queuePanel:cycle` continua valendo (tecla F).
- **RF-007**: Nenhuma função das specs 001 a 011 é removida.
- **RF-008**: Alvos de toque com pelo menos 44 px, foco visível, contraste de texto de pelo menos 4,5:1 e respeito a "reduzir movimento".

### Entidades-chave
- Nenhuma nova. `player.queuePanel` ganha uma forma direta de escolha.

## Critérios de sucesso
- **CS-001**: Do resultado da busca até entrar na fila: 2 toques (com nome salvo).
- **CS-002**: Qualquer ajuste da música atual em até 3 toques a partir de qualquer aba.
- **CS-003**: Em 1080p, o título da próxima música (até 20 letras) tem pelo menos 200 px de letra e a linha atual da letra, 88 px.

## Fora de escopo
- Tema claro e escolha de cores.
- Identificar pessoas por conta ou aparelho.
- Avisar o celular com a tela bloqueada.
