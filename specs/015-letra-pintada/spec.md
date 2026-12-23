# Especificação: Letra pintada palavra por palavra

**Branch**: `claude/project-thread-fhpzu4` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [005](../005-aparencia-letra/spec.md), [007](../007-separar-voz/spec.md), [011](../011-avancar-voltar/spec.md), [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Seguir o canto pela letra (Prioridade: P1)
Quem canta vê o amarelo avançar pela linha atual, palavra por palavra, junto com a música.

**Por que essa prioridade**: hoje a linha fica amarela de uma vez e não mostra em que palavra a música está.
**Teste independente**: tocar uma música com tempo por palavra e olhar a TV.
**Critérios de aceite**:
1. **Dado** uma letra com tempo por palavra, **quando** a linha é cantada, **então** o amarelo avança da esquerda para a direita, e o que falta cantar fica branco.
2. **Dado** que pausei, mudei o ponto da música ou ajustei o atraso da letra, **quando** olho a TV, **então** a pintura está no lugar certo.
3. **Dado** uma música com voz e banda separadas e letra só com tempo por linha, **quando** a separação termina, **então** o tempo das palavras é achado na voz, sem ação de ninguém.
4. **Dado** uma letra com tempo por palavra, **quando** desligo "Pintar palavra por palavra" na aba Letra da TV ou do celular, **então** a linha atual fica inteira amarela na hora; **quando** religo, a pintura volta no ponto certo.

### Casos de borda
- Sem tempo por palavra (música original sem ele no LRCLIB): a linha inteira fica amarela, como antes.
- A letra não corresponde ao vídeo (ex.: clipe encurtado): a linha inteira fica amarela.
- Linha que não coube no trecho ou em outro alfabeto: só ela fica inteira em amarelo.
- Tempo achado no meio da música: a pintura começa na hora.

## Requisitos

### Funcionais
- **RF-001**: O sistema DEVE usar o tempo por palavra do LRCLIB quando a letra tiver.
- **RF-002**: Entre letras com a mesma pontuação, a busca DEVE preferir a que tem tempo por palavra.
- **RF-003**: Em músicas separadas sem esse tempo, o sistema DEVE achá-lo na faixa de voz, no próprio computador.
- **RF-004**: Achar as palavras e baixar o modelo NÃO DEVEM atrasar o "banda pronta"; o download NÃO DEVE segurar outras separações.
- **RF-005**: Se menos de 60% das linhas concordarem com o mesmo atraso, o resultado da voz NÃO DEVE ser usado.
- **RF-006**: Quando o resultado da voz é usado, as linhas DEVEM ser corrigidas pelo atraso encontrado entre a letra e o vídeo.
- **RF-007**: O resultado DEVE ficar no cache da música, ligado à letra usada.
- **RF-008**: "Cantar de novo" uma música antiga DEVE procurar a mesma letra com tempo por palavra.
- **RF-009**: Na troca de letra, o celular DEVE mostrar quais são "palavra por palavra".
- **RF-010**: A aba Letra da TV e a do celular DEVEM permitir escolher entre pintar palavra por palavra (padrão) e a linha inteira. A escolha vale para todas as telas, sobrevive a reinícios e só muda a exibição.

### Entidades-chave
- **Palavra** (`lyrics.synced[].words`): `[início, fim, do caractere, até o caractere]`, tempos em segundos.
- **Origem** (`lyrics.timing`): `words` (LRCLIB), `voice` (voz) ou `line` (a voz não bateu com a letra).

## Critérios de sucesso
- **CS-001**: Nada novo para instalar em quem já tem a separação; só um download de modelo, automático.
- **CS-002**: Em músicas com referência, pelo menos 80% das palavras a até 0,4 s dela, descontada a diferença mediana.

## Fora de escopo
- Estimar palavras sem a voz (59% a 64% dentro de 0,4 s: pior que não pintar). Pintura por sílaba. Editar tempos à mão. Enviar tempos ao LRCLIB.
