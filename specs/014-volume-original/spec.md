# Especificação: Volume da música original

**Branch**: `claude/project-thread-kcuvtd` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [007](../007-separar-voz/spec.md), [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Ajustar o volume quando a música toca no original (Prioridade: P1)
A separação falhou (ou ninguém pediu) e a música toca com o som do vídeo. Pela aba Som, qualquer pessoa abaixa ou aumenta esse som.

**Por que essa prioridade**: nas músicas separadas já há volume de voz e banda; na original não havia nenhum, só o do computador.
**Teste independente**: tocar uma música cuja separação falha, mudar o volume no celular e ouvir a mudança na TV.
**Critérios de aceite**:
1. **Dado** uma música que não deu para separar, **quando** abro a aba Som, **então** vejo o aviso da falha e o controle "Volume da música".
2. **Dado** uma música tocando no original por escolha, ou enquanto a banda é preparada, **quando** abro a aba Som, **então** vejo o mesmo controle.
3. **Dado** o controle na tela, **quando** arrasto, **então** o som do vídeo na TV muda durante o arraste, sem pausar.
4. **Dado** que a banda ficou pronta, **quando** a troca acontece, **então** o controle dá lugar aos volumes de voz e banda.

### Casos de borda
- TV parada esperando a banda: nada está tocando, então o controle não aparece.
- Separação não instalada: a aba Som aparece só com o volume, sem oferecer tirar a voz.
- Volume em 0%: o vídeo segue tocando, sem som.
- Estado gravado antes desta versão: começa em 100%.

## Requisitos

### Funcionais
- **RF-001**: O volume DEVE valer para toda música que toca com o som do vídeo, de 0 a 100%, em passos de 5% no celular e de 10% na TV.
- **RF-002**: O volume DEVE ficar valendo para as próximas músicas originais e sobreviver a reinício, como os de voz e banda (spec 007). Padrão: 100%.
- **RF-003**: Ele NÃO DEVE mudar os volumes de voz e banda, nem o contrário.
- **RF-004**: O menu Som da TV DEVE ter o mesmo ajuste.
- **RF-005**: A aba Som (celular) e o menu Som (TV) DEVEM aparecer mesmo sem a separação instalada. Isto substitui o comportamento da spec 012, que os escondia.

### Entidades-chave
- **Volumes** (`player.mix`): ganha `original`, de 0 a 1.

## Critérios de sucesso
- **CS-001**: Do Controle aberto, mudar o volume leva um gesto.

## Fora de escopo
- Volume acima de 100% (o player do YouTube não permite). Igualar o volume entre músicas. Volume geral do computador. Volume próprio para cada música.
