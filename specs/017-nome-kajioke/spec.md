# Especificação: Nome Kajiokê

**Branch**: `claude/project-thread-r4seur` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [008](../008-instaladores/spec.md), [016](../016-logo-identidade/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: O karaokê da família (Prioridade: P1)
O app passa a se chamar **Kajiokê**: Kaji, do sobrenome Kajihara, com o "okê" de karaokê.

**Por que essa prioridade**: "Karaokê Central" descrevia o programa, mas não tinha personalidade.
**Teste independente**: abrir a TV e o celular; atualizar uma instalação da 1.1.0.
**Critérios de aceite**:
1. **Dado** a TV ou o celular aberto, **quando** olho a abertura e a aba do navegador, **então** leio "Kajiokê".
2. **Dado** uma instalação da 1.1.0, **quando** instalo a versão nova, **então** a fila, o histórico e as faixas separadas continuam.
3. **Dado** o Windows com a 1.1.0, **quando** atualizo, **então** os atalhos com o nome antigo saem e entram os novos.
4. **Dado** que ninguém escolheu outro nome, **quando** abro o karaokê, **então** o endereço dos celulares é `kajioke.local`; um nome já escolhido continua valendo.

### Casos de borda
- macOS: o app antigo fica em Aplicativos ao lado do novo; o README pede para apagá-lo.
- Regras de firewall já criadas continuam valendo e podem ser removidas pelo app.

## Requisitos

### Funcionais
- **RF-001**: Telas, terminal, atalhos e README DEVEM usar "Kajiokê"; nomes de arquivo usam "Kajioke", sem acento.
- **RF-002**: Na abertura da TV, "Kaji" DEVE ficar amarelo e "okê" branco.
- **RF-003**: DEVEM continuar iguais, para não quebrar quem já usa: a pasta de dados, o identificador do instalador do Windows e do app do macOS, o comando e a pasta do app no Linux e o nome das regras de firewall.
- **RF-004**: O endereço padrão dos celulares DEVE ser `kajioke.local`. Altera o RF-001 da spec 010.

## Critérios de sucesso
- **CS-001**: Nenhum dado perdido ao atualizar da 1.1.0.

## Fora de escopo
- Nome do repositório e do pacote. Título da constituição, que exige PR próprio. Specs antigas e notas da 1.1.0.
