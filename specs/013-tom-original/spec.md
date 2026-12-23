# Especificação: Mostrar o tom original da música

**Branch**: `claude/project-thread-eu01ry` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [007](../007-separar-voz/spec.md), [009](../009-alterar-tom/spec.md), [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Saber em que tom a música está (Prioridade: P1)
Quem canta vê o tom da gravação original ao lado de "Tom", no menu Som, e decide se sobe ou desce.

**Por que essa prioridade**: o controle de tom (spec 009) hoje só mostra quanto mudou, não de onde se partiu.
**Teste independente**: tocar uma música separada e abrir o Som no celular e na TV.
**Critérios de aceite**:
1. **Dado** uma música com voz e banda prontas e tom identificado, **quando** abro o Som (celular ou TV), **então** vejo o tom original (ex.: "Lá menor") ao lado de "Tom", menor e mais suave que o rótulo.
2. **Dado** que mudei o tom, **quando** olho o Som, **então** o nome acompanha: "Lá menor" em +0,5 vira "Si♭ menor"; em 0, volta ao original.
3. **Dado** uma música separada antes desta versão, **quando** ela volta para a fila, **então** o tom é identificado sem separar de novo.

### Casos de borda
- Identificação sem segurança suficiente: nada aparece ao lado de "Tom".
- A identificação falha: a música continua pronta e o controle de tom funciona como antes.
- Música com áudio original do YouTube: o controle de tom não existe (spec 009), então o tom original também não aparece.
- Música que muda de tom no meio: aparece o tom predominante, ou nada.

## Requisitos

### Funcionais
- **RF-001**: Depois de separar, o servidor DEVE identificar o tom original no próprio computador, sem consultar nenhum serviço.
- **RF-002**: A identificação NÃO DEVE atrasar o "banda pronta" nem passar na frente de uma separação pendente.
- **RF-003**: O resultado DEVE ficar no cache da música (`meta.json`) e ser reaproveitado.
- **RF-004**: Com confiança abaixo de 50%, as telas NÃO DEVEM mostrar tom.
- **RF-006**: O nome mostrado DEVE ser o do tom em que a música está tocando, com a mudança da spec 009.
- **RF-005**: O nome aparece em português: "Lá menor", "Si♭ maior".

### Entidades-chave
- **Tom original** (`meta.json` → `key`): `{ tonic: 0 a 11 (0 = Dó), mode: "major" | "minor", confidence: 0 a 1 }`. No estado, `stems.items[videoId].keys` são os 12 nomes prontos para mostrar, a partir do original, um a cada meio tom.

## Critérios de sucesso
- **CS-001**: Nada novo para instalar em quem já tem a separação.
- **CS-002**: Identificação em poucos segundos por música, só com CPU.

## Fora de escopo
- Corrigir o tom à mão. Sugerir tom para o cantor. Tom na busca ou na fila. Tom de músicas não separadas.
