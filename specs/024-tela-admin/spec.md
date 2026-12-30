# Especificação: Tela de admin

**Branch**: `claude/project-thread-ywtqvz` · **Status**: Rascunho · **Criada em**: 2026-12-30
**Depende de**: [022](../022-congelar-pessoa/spec.md), [023](../023-banda-com-coro/spec.md), [010](../010-endereco-personalizado/spec.md), [019](../019-tela-tv-discreta/spec.md) · **Constituição**: 2.0.0
**Desenho**: [página Admin no Figma](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=25-1792)

## Cenários de uso e testes

### História 1: Abrir o admin com segurança (Prioridade: P1)
O dono da festa abre `/admin` no computador do Kajiokê sem senha. No celular, digita o PIN que ele mesmo criou.

**Por que essa prioridade**: sem isso, qualquer convidado mudaria as regras da festa.
**Teste independente**: abrir `/admin` no computador, num celular com o PIN certo e em outro com o PIN errado.
**Critérios de aceite**:
1. **Dado** o computador do Kajiokê, **quando** abro `/admin`, **então** a tela abre direto.
2. **Dado** um celular, **quando** abro `/admin`, **então** ele pede o PIN de 4 números.
3. **Dado** que nenhum PIN foi definido, **então** o admin não abre pelo celular e a tela explica que ele é criado no computador.
4. **Dado** que esqueci o PIN, **então** defino outro em Rede e acesso, no computador, sem precisar do antigo.
5. **Dado** que o PIN mudou, **então** os celulares que usavam o antigo precisam digitar o novo.

### História 2: Definir o PIN na instalação (Prioridade: P1)
O Kajiokê nunca vem com um PIN pronto. Quem instala escolhe o seu.

**Critérios de aceite**:
1. **Dado** o instalador do Windows, **então** uma das telas pede o PIN.
2. **Dado** o Mac, o Linux ou uma atualização, sem PIN definido, **então** o computador pede o PIN na primeira abertura.

### História 3: Comandar a festa (Prioridade: P1)
**Teste independente**: com dois celulares, mudar cada regra e conferir o efeito.
**Critérios de aceite**:
1. **Dado** um limite de músicas por pessoa, **quando** alguém tenta passar dele, **então** a música não entra e o celular explica por quê.
2. **Dado** o revezamento ligado, **quando** quem ainda não cantou coloca uma música, **então** ela entra na frente das de quem já cantou.
3. **Dado** "Só o admin" em pular, ordem ou som, **então** esse controle some do celular dos convidados e o servidor recusa o pedido.
4. **Dado** a lista de quem está na fila, **então** posso congelar e descongelar qualquer pessoa.
5. **Quando** começo uma festa nova e confirmo, **então** a fila e a lista do que já tocou ficam vazias, e as configurações continuam.

### História 4: Escolher o som e o modelo (Prioridade: P1)
**Critérios de aceite**:
1. **Dado** a tela Som, **então** escolho como a música entra na fila, os volumes, o limite de espaço e posso apagar as músicas preparadas.
2. **Dado** o modelo de separação, **então** escolho entre Rápido e Detalhado, vejo o tempo de cada um neste computador e o andamento do download.
3. **Dado** a banda com coro desligada, **então** essa opção some dos celulares.
4. **Dado** um computador sem a separação instalada, **então** a tela diz isso e como instalar, e só a música original pode ser escolhida.

### História 5: Ajustar a TV e a letra (Prioridade: P2)
1. **Dado** as telas TV e Letra, **quando** mudo uma opção, **então** a TV muda na hora e um exemplo ao lado mostra como fica.
2. **Dado** a escolha da fila na TV, **então** ela é lembrada na próxima vez que o Kajiokê abrir.

### História 6: Usar pelo celular (Prioridade: P2)
1. **Dado** o PIN certo, **então** todas as seções podem ser abertas no celular, menos trocar o endereço e o PIN, que são só no computador.

### Casos de borda
- PIN errado 5 vezes seguidas: aquele aparelho espera 1 minuto.
- Alguém já passou do limite quando ele diminui: as músicas ficam, e a pessoa só não coloca outra.
- Revezamento ligado no meio da festa: vale para as próximas músicas, sem embaralhar a fila.
- Arrastar uma música à mão vale mais que o revezamento.
- Apagar músicas preparadas: as da fila e a que está tocando ficam.
- Opção definida por variável de ambiente: aparece travada, com o motivo.
- Dois admins abertos: os dois veem a mesma coisa, e vale a última mudança.

## Requisitos

### Funcionais
- **RF-001**: O admin DEVE ter as seções Festa, TV, Letra, Som e Rede e acesso.
- **RF-002**: O servidor DEVE conferir a permissão em cada ação de admin. Esconder o botão não basta.
- **RF-003**: O PIN DEVE ter 4 números, não ter valor padrão e ser guardado de forma que não dê para ler.
- **RF-004**: O acesso sem PIN DEVE valer só para páginas abertas no próprio computador e servidas pelo Kajiokê. Outro site aberto nesse computador NÃO DEVE conseguir usá-lo.
- **RF-005**: Os valores iniciais DEVEM manter o Kajiokê como é hoje: sem limite por pessoa, sem revezamento e tudo liberado para todos.
- **RF-006**: As configurações DEVEM ficar num arquivo separado do da fila.
- **RF-007**: "Começar festa nova" DEVE pedir confirmação e dizer quantas músicas serão apagadas.
- **RF-008**: A contagem antes da música DEVE poder mudar, e o tempo de espera da fila DEVE usar o mesmo valor. O padrão continua 5 segundos.
- **RF-009**: O admin DEVE poder desligar a legenda do YouTube automática e a letra escondida em karaokê.
- **RF-010**: Os controles da TV no próprio computador DEVEM continuar funcionando, mesmo com "Só o admin".
- **RF-011**: A escolha da fila na TV DEVE ser lembrada. Substitui a spec 019, RF-005, só nessa parte. Sem escolha feita, ela continua começando escondida.

### Entidades-chave
- **Configurações**: regras da festa, da TV, da letra e da separação.
- **PIN**: resumo criptográfico do número, nunca o número.
- **Acesso**: celular que acertou o PIN, até o PIN mudar.

## Critérios de sucesso
- **CS-001**: Qualquer configuração fica a no máximo 3 toques do início do admin.
- **CS-002**: Sem o PIN, nenhuma ação de admin funciona a partir de outro aparelho, nem enviada direto ao servidor.
- **CS-003**: Quem atualizar e não abrir o admin não percebe diferença nas regras da festa.

## Fora de escopo
- Mais de um PIN ou níveis de acesso.
- Abrir o admin pela internet.
- Várias festas guardadas.

## Questões em aberto
- [PRECISA ESCLARECER: as telas de definir o PIN, no instalador e na primeira abertura, ainda não foram desenhadas. Proposta: um passo no instalador e uma página simples antes da TV, com "Agora não".]
- [PRECISA ESCLARECER: as versões para celular de TV, Som e Rede e acesso não foram desenhadas. Proposta: seguir o modelo de Festa e Letra.]
