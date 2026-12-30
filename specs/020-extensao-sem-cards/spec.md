# Especificação: Vídeo sem os cards do YouTube

**Branch**: `claude/project-thread-vlzvuk` · **Status**: Em validação · **Criada em**: 2026-12-29
**Depende de**: [008](../008-instaladores/spec.md), [019](../019-tela-tv-discreta/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Ler a letra do vídeo até o fim (Prioridade: P1)
Muitos canais põem vídeos sugeridos e o círculo do canal sobre os últimos segundos. Em vídeo de karaokê, eles tampam a letra.

**Por que essa prioridade**: sem ler a letra, não dá para cantar o fim da música.
**Teste independente**: com a extensão ativa, tocar na TV os últimos 20 segundos de um karaokê que tenha tela final.
**Critérios de aceite**:
1. **Dado** a extensão ativa, **quando** o vídeo chega ao fim, **então** os cards não aparecem e o vídeo não escurece.
2. **Dado** a extensão ativa, **quando** abro o YouTube ou outro site com vídeo do YouTube, **então** nada muda neles.
3. **Dado** que a extensão não está ativa, **então** o Kajiokê funciona como antes, com os cards.

### História 2: Escolher na instalação (Prioridade: P1)
1. **Dado** o instalador do Windows, **então** há uma opção desmarcada para esconder os cards. **Quando** a marco, **então** o Kajiokê abre no passo a passo, que termina na TV.
2. **Dado** o Linux, **então** a instalação pergunta se quero esconder os cards. **Dado** o macOS, que não tem instalador, **então** há um arquivo para isso ao lado do app.
3. **Dado** que pulei essa etapa, **então** a tela inicial da TV tem um atalho para ela, até eu ativar.
4. **Dado** que atualizo o Kajiokê, **então** a extensão ativada continua funcionando.

### História 3: Ativar no navegador que uso (Prioridade: P1)
Ordem de prioridade: Chrome, Edge e Safari. Outros navegadores Chromium aproveitam o caminho do Chrome.
1. **Dado** a página `/extensao`, **então** ela reconhece o navegador e mostra só os passos dele, com botões para abrir a pasta e copiar o endereço.
2. **Quando** a ativação dá certo, **então** a página avisa sozinha e oferece abrir a TV.
3. **Dado** o Safari, **então** os cards somem com uma folha de estilo, porque ele não aceita a extensão.
4. **Dado** o Firefox ou outro computador, **então** a página diz onde abrir.

### História 4: Legenda do YouTube fácil de ler (Prioridade: P2)
1. **Dado** a extensão ativa e a legenda do YouTube ligada (spec 018), **então** ela aparece no centro e a 12% da borda de baixo, em vez de colada à esquerda.
2. **Dado** uma legenda que o autor pôs no alto, **então** ela continua no alto.
3. **Dado** o Safari, **então** a legenda não muda, porque a folha de estilo dele vale para todo o YouTube.

### Casos de borda
- A pasta não abre: o caminho aparece na página, com botão de copiar.
- O YouTube muda o nome interno dos cards: eles voltam a aparecer e nada mais quebra.

## Requisitos

### Funcionais
- **RF-001**: A extensão DEVE mexer só na tela final e na posição da legenda, e só no player que a TV do Kajiokê marcou.
- **RF-002**: A extensão NÃO DEVE pedir permissões, ter código executável, usar a rede ou mexer em anúncios.
- **RF-003**: A instalação DEVE ser opcional e desmarcada por padrão.
- **RF-005**: A página `/extensao` DEVE mostrar o caminho e abrir a pasta só no computador do karaokê.
- **RF-006**: Cada versão publicada DEVE trazer a extensão como arquivo separado, para quem abre a TV em outro computador.
- **RF-004**: A extensão DEVE ficar numa pasta do usuário, fora do app. Ao abrir, o Kajiokê DEVE atualizar essa pasta, se ela existir.

## Critérios de sucesso
- **CS-001**: Nenhum card visível nos últimos 20 segundos de vídeos que têm tela final.

## Fora de escopo
- Ativar a extensão sem a pessoa: o Chrome só aceita, no Windows e no macOS, instaladores que apontem para a Chrome Web Store, e ainda pede confirmação ([regras](https://developer.chrome.com/docs/extensions/how-to/distribute/install-extensions)).
- Publicar na Chrome Web Store.
- Firefox.
- Extensão própria para o Safari: exige um app assinado e a conta paga da Apple.
