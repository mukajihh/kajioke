# Especificação: Tela de admin

**Branch**: `claude/project-thread-ywtqvz` · **Status**: Em implementação · **Criada em**: 2026-12-30
**Depende de**: [022](../022-ausente/spec.md), [023](../023-banda-com-coro/spec.md), [010](../010-endereco-personalizado/spec.md), [019](../019-tela-tv-discreta/spec.md) · **Constituição**: 2.0.0
**Desenho**: [página Admin no Figma](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=25-1792)

## Cenários de uso e testes

### História 1: Abrir o admin com segurança (Prioridade: P1)
O dono da festa abre `/admin` no computador do Kajiokê sem senha. No celular, digita o PIN.

**Por que essa prioridade**: sem isso, qualquer convidado mudaria as regras da festa.
**Teste independente**: abrir `/admin` no computador, num celular com o PIN certo e em outro com o PIN errado.
**Critérios de aceite**:
1. **Dado** o computador do Kajiokê, **quando** abro `/admin`, **então** a tela abre direto.
2. **Dado** um celular, **quando** abro `/admin`, **então** ele pede o PIN de 4 números.
3. **Dado** um celular pedindo o PIN, **então** a tela diz que o PIN sorteado está na janela do Kajiokê, no computador da festa.
4. **Dado** que esqueci o PIN, **então** defino outro em Rede e acesso, no computador, sem precisar do antigo.
5. **Dado** que o PIN mudou, **então** os celulares que usavam o antigo precisam digitar o novo.

### História 2: Ter um PIN sem número padrão (Prioridade: P1)
O Kajiokê sorteia um PIN e mostra no terminal ao abrir, igual no Windows, no Mac e no Linux.

**Teste independente**: abrir o Kajiokê sem PIN definido, ler o número no terminal e entrar com ele pelo celular.

**Critérios de aceite**:
1. **Dado** que ninguém definiu um PIN, **quando** o Kajiokê abre, **então** o Kajiokê sorteia um PIN e o mostra no terminal em que foi aberto.
2. **Dado** um PIN sorteado, **quando** fecho e abro o Kajiokê, **então** ele sorteia outro.
3. **Quando** defino um PIN em Rede e acesso, **então** ele vale também nas próximas aberturas, sem sorteio, e não aparece no terminal.

### História 3: Comandar a festa (Prioridade: P1)
**Teste independente**: com dois celulares, mudar cada regra e conferir o efeito.
**Critérios de aceite**:
1. **Dado** o limite de músicas por pessoa, que começa em "Sem limite", **então** posso mudar para 0, 1, 2 e assim por diante.
2. **Dado** um limite, **quando** alguém tenta passar dele, **então** a música não entra e o celular explica por quê.
3. **Dado** o revezamento, que começa desligado, **quando** ligo e quem ainda não cantou coloca uma música, **então** ela entra na frente das de quem já cantou.
4. **Dado** "Só o admin" em pular, ordem ou som, **então** esse controle some do celular dos convidados e o servidor recusa o pedido.
5. **Dado** a lista de quem está na fila, **então** posso marcar qualquer pessoa como ausente ou de volta.
6. **Quando** começo uma festa nova e confirmo, **então** a música atual para, a fila e a lista do que já tocou ficam vazias, e as configurações continuam.

### História 4: Escolher o som e o modelo (Prioridade: P1)
**Critérios de aceite**:
1. **Dado** a tela Som, **então** escolho como a música entra na fila, os volumes iniciais, o limite de espaço e posso apagar as músicas preparadas.
2. **Dado** o modelo de separação, **então** escolho entre Rápido, Detalhado e Com coro, vejo o tempo de cada um neste computador e o andamento do download.
3. **Dado** qualquer modelo escolhido, **então** os celulares dos convidados não mostram essa escolha: ela vale para a festa toda.
4. **Dado** um computador sem a separação instalada, **então** a tela diz isso e como instalar, e só a música original pode ser escolhida.
5. **Dado** uma música que toca pela primeira vez, **então** ela começa com os volumes definidos no admin.
6. **Dado** que alguém mudou um volume durante a música, **então** ela guarda o valor novo e o usa quando tocar de novo. A próxima música não é afetada.

### História 5: Ajustar a TV e a letra (Prioridade: P2)
1. **Dado** as telas TV e Letra, **quando** mudo uma opção, **então** a TV muda na hora e um exemplo ao lado mostra como fica.
2. **Dado** a escolha da fila na TV, **então** ela é lembrada na próxima vez que o Kajiokê abrir.

### História 6: Usar pelo celular (Prioridade: P2)
1. **Dado** o PIN certo, **então** o admin abre direto na seção Festa.
2. **Quando** toco no menu do cabeçalho, **então** um menu lateral mostra as cinco seções, com a atual destacada.
3. **Quando** escolho uma seção, toco no X ou fora do menu, **então** ele fecha.
4. **Dado** o celular, **então** posso mudar tudo, menos trocar o endereço, trocar o PIN e fechar o admin para celulares, que são só no computador.

### Casos de borda
- O admin muda um volume inicial durante uma música: vale na hora se ninguém ajustou aquele volume nela. Músicas já ajustadas ficam como estão.
- Alguém mudou só a voz: a banda daquela música continua seguindo o valor do admin.
- Limite 0: ninguém coloca música nova, e a fila toca até acabar. Serve para encerrar a festa. O celular avisa que a fila está fechada.
- PIN errado 5 vezes seguidas: aquele aparelho espera 1 minuto.
- Alguém já passou do limite quando ele diminui: as músicas ficam, e a pessoa só não coloca outra.
- Revezamento ligado no meio da festa: vale para as próximas músicas, sem embaralhar a fila.
- Arrastar uma música à mão vale mais que o revezamento.
- Apagar músicas preparadas: as da fila e a que está tocando ficam.
- Opção definida por variável de ambiente: aparece travada, com o motivo.
- "Só o admin" em pular vale também para voltar ao início, avançar e retroceder: avançar até o fim é o mesmo que pular.
- Com "Só o admin", cada pessoa ainda tira da fila e ajusta a própria música enquanto ela espera.
- O Kajiokê reabriu: os celulares do admin digitam o PIN de novo, mesmo o definido.
- Dois admins abertos: os dois veem a mesma coisa, e vale a última mudança.

## Requisitos

### Funcionais
- **RF-001**: O admin DEVE ter as seções Festa, TV, Letra, Som e Rede e acesso.
- **RF-002**: O servidor DEVE conferir a permissão em cada ação de admin. Esconder o botão não basta.
- **RF-003**: O PIN DEVE ter 4 números e NÃO DEVE ter valor padrão. O PIN definido por alguém DEVE ser guardado de forma que não dê para ler. O sorteado fica só na memória e aparece no terminal e em Rede e acesso, no computador.
- **RF-004**: O acesso sem PIN DEVE valer só para páginas abertas no próprio computador e servidas pelo Kajiokê. Outro site aberto nesse computador NÃO DEVE conseguir usá-lo.
- **RF-005**: Os valores iniciais DEVEM manter as regras de hoje: sem limite por pessoa, sem revezamento, tudo liberado para todos, voz em 0%, banda e original em 100%.
- **RF-006**: As configurações DEVEM ficar num arquivo separado do da fila.
- **RF-007**: "Começar festa nova" DEVE pedir confirmação e dizer quantas músicas serão apagadas.
- **RF-008**: A contagem antes da música DEVE poder mudar, e o tempo de espera da fila DEVE usar o mesmo valor. O padrão continua 5 segundos.
- **RF-009**: O admin DEVE poder desligar a legenda do YouTube automática e a letra escondida em karaokê.
- **RF-010**: Os controles da TV no próprio computador DEVEM continuar funcionando, mesmo com "Só o admin".
- **RF-011**: A escolha da fila na TV DEVE ser lembrada. Substitui a spec 019, RF-005, só nessa parte. Sem escolha feita, ela continua começando escondida.
- **RF-012**: O ajuste de volume DEVE ser guardado por vídeo e por volume (voz, banda e original), e continuar depois de reiniciar e de começar uma festa nova. Substitui o volume único para todas as músicas das specs 007 e 014.

### Entidades-chave
- **Volume da música**: o que alguém mudou naquele vídeo. O resto vem do valor inicial.
- **Configurações**: regras da festa, da TV, da letra e da separação.
- **PIN**: definido por alguém (guardado só o resumo criptográfico) ou sorteado ao abrir (só na memória).
- **Acesso**: celular que acertou o PIN, até o PIN mudar.

## Critérios de sucesso
- **CS-001**: Qualquer configuração fica a no máximo 3 toques da tela que abre primeiro, a Festa.
- **CS-002**: Sem o PIN, nenhuma ação de admin funciona a partir de outro aparelho, nem enviada direto ao servidor.
- **CS-003**: Quem atualizar e não abrir o admin não percebe diferença nas regras da festa.

## Fora de escopo
- Pedir o PIN no instalador.
- Mais de um PIN ou níveis de acesso.
- Abrir o admin pela internet.
- Várias festas guardadas.

## Questões em aberto
- Nenhuma.
