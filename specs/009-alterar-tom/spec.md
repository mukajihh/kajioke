# Especificação: Alterar o tom da música

**Branch**: `claude/project-thread-xxeiue` · **Status**: Em andamento · **Criada em**: 2026-12-23
**Depende de**: [007](../007-separar-voz/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Cantar no meu tom (Prioridade: P1)
Quem canta sobe ou desce o tom da música que está tocando, de meio em meio tom, para caber na própria voz.
Voz e banda mudam **juntas**, sem mudar a velocidade: a letra e o vídeo continuam em sincronia.

**Por que essa prioridade**: é o pedido; muita música original fica alta ou baixa demais para quem canta.
**Teste independente**: tocar uma música separada, tocar em **+** no Tom e ouvir voz e banda subirem meio tom.
**Critérios de aceite**:
1. **Dado** uma música tocando com voz e banda separadas, **quando** alguém toca em **−** ou **+** no Tom (celular ou barra da TV), **então** as duas faixas mudam meio tom na TV e todas as telas mostram o novo valor.
2. **Dado** um tom alterado, **quando** alguém toca em **Normal**, **então** a música volta ao tom original.
3. **Dado** um tom alterado, **quando** a música é pausada, continuada ou recomeçada, **então** o tom continua e as faixas seguem em sincronia com o vídeo.

### História 2: O tom é de cada música (Prioridade: P1)
1. **Dado** que mudei o tom da minha música, **quando** começa a próxima, **então** ela toca no tom dela (original, se ninguém mudou).
2. **Dado** uma música do histórico cantada em outro tom, **quando** alguém toca em "Cantar de novo", **então** ela volta com o mesmo tom.

### Casos de borda
- Música adicionada como **vídeo original do YouTube**, ou ainda sem faixas prontas: o controle de tom não aparece (o áudio vem do player do YouTube, que não permite mudar o tom).
- Passar a música para áudio original e depois de volta para separada mantém o tom escolhido.
- A tela da TV aberta por um endereço que não é `localhost` pode não ter o recurso do navegador necessário: a música segue no tom original, o Tom volta a 0 e aparece um aviso.

## Requisitos

### Funcionais
- **RF-001**: Cada item da fila tem `tone`, inteiro de −6 a +6 semitons, padrão 0, gravado com o estado e copiado em `queue:readd`.
- **RF-002**: Evento `tone:set { id, step }` (soma) ou `{ id, tone }` (valor absoluto) altera o item atual ou da fila e difunde o estado. Item com áudio original → `{ ok: false, error }`.
- **RF-003**: A TV aplica o mesmo tom às faixas de voz e banda, sem mudar a velocidade, e compensa o atraso do processamento para manter a sincronia da spec 007 (≤ ~150 ms).
- **RF-008**: Para manter a sincronia, a TV muda a velocidade das faixas em no máximo 1% (não se percebe como mudança de andamento) e, com as faixas já alinhadas, não a muda. Depois da primeira mudança de tom da sessão, trocar o tom ou voltar ao normal não muda o ponto da música.
- **RF-004**: No tom 0, o som não passa pelo processamento (qualidade idêntica à de antes).
- **RF-005**: O controle aparece no bloco Som do celular e na barra da TV só quando a música atual toca com as faixas separadas.
- **RF-006**: Se a TV principal não conseguir mudar o tom, avisa (`tv:tone-error { itemId }`); o servidor volta o tom do item a 0 e mostra o aviso em todas as telas.
- **RF-007**: As telas mostram o valor em **tons**: cada toque soma 0,5 (meio tom), de −3 a +3; no original, "Normal". Internamente, `tone` continua em semitons.

### Entidades-chave
- **Item da fila**: ganha `tone` (semitons).

## Critérios de sucesso
- **CS-001**: Um tom de 440 Hz tocado em +2 sai em ~494 Hz (erro menor que 1%), com a mesma duração.
- **CS-002**: Mudar o tom custa 1 toque por meio tom e é ouvido em menos de 1 segundo.

## Fora de escopo
- Mudar o tom do vídeo original do YouTube. Tons diferentes para voz e banda. Detectar o tom da música ou sugerir um tom para o cantor. Escolher o tom antes de a música começar. Mudar a velocidade.
