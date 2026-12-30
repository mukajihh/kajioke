# Especificação: Tela da TV mais discreta

**Branch**: `claude/project-thread-vlzvuk` · **Status**: Em validação · **Criada em**: 2026-12-30
**Depende de**: [002](../002-tv-sidesheet/spec.md), [007](../007-separar-voz/spec.md), [011](../011-avancar-voltar/spec.md), [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Ler a letra que já vem no vídeo (Prioridade: P1)
Num vídeo de karaokê do YouTube com o áudio original, a letra faz parte da imagem. A interface da TV não pode ficar na frente dela.

**Por que essa prioridade**: sem ler a letra, não dá para cantar.
**Teste independente**: tocar um vídeo de karaokê com letra na imagem e conferir que a interface não encosta nela.
**Critérios de aceite**:
1. **Dado** uma música tocando, **então** música, artista, quem canta e a próxima pessoa ficam numa faixa só, nos 10% de cima da tela.
2. **Dado** um título longo, **então** ele termina em reticências, sem abrir outra linha.
3. **Quando** mexo o mouse, **então** o menu e a barra aparecem menores que antes, e o menu abre abaixo da faixa.
4. **Dado** o cartão da próxima pessoa, **então** o QR code continua lá e pode ser lido.

5. **Dado** o fim do vídeo, **então** ele continua aparecendo até acabar, sem ser coberto.

6. **Dado** um vídeo de karaokê na fila, **quando** ele toca, **então** a letra do Kajiokê começa escondida, com o áudio original ou com a banda separada.
7. **Dado** esse vídeo tocando, **quando** ligo "Mostrar a letra na TV" no celular, **então** ela aparece só nessa música. Escolher uma letra em "Trocar" também a mostra.

### História 2: Saber que áudio está tocando (Prioridade: P1)
Quando algo soa estranho, uma olhada na TV diz se o som é o do vídeo ou o da banda separada.

**Teste independente**: tocar uma música em cada situação abaixo e ler a etiqueta.
**Critérios de aceite**:
1. **Dado** voz e banda separadas tocando, **então** a etiqueta diz "Banda separada", em verde.
2. **Dado** uma música pedida no original, **então** a etiqueta diz "Áudio original", em cor neutra.
3. **Dado** que pediram a banda e o som ainda é o do vídeo, **então** a etiqueta fica amarela e diz o motivo: "Áudio original: preparando a banda" ou "Áudio original: a banda falhou".

### História 5: A música em destaque (Prioridade: P1)
1. **Dado** um título "Artista - Música" ou "Música - Artista", **então** a TV destaca o nome da música, e o artista vem depois, menor.
2. **Dado** a próxima música, a fila e o histórico na TV, **então** aparece "Música · Artista".
3. **Dado** um título que o acervo não reconhece, ou sem internet, **então** vale a ordem mais comum, "Artista - Música".

### História 3: Tempo para se preparar (Prioridade: P2)
1. **Dado** a próxima música, **então** a contagem vai de 5 a 0 antes do vídeo.

### História 4: TV sem a fila (Prioridade: P1)
1. **Quando** abro o karaokê, **então** a fila não aparece na TV, qualquer que tenha sido a escolha da última vez.
2. **Quando** alguém aperta **F** na TV ou escolhe "Sempre" no celular ou no menu, **então** a fila aparece na hora.

### Casos de borda
- Fila aberta na TV: a etiqueta de áudio aparece no cartão da música, dentro da fila.
- As faixas demoram a carregar ou o navegador recusa o som delas: a etiqueta segue o que se ouve, não o que foi pedido.
- Aviso durante a música: ocupa só a faixa de cima por 6 segundos, sem descer sobre a letra.
- Letra sem tempo (coluna à direita): a faixa termina antes da coluna.

## Requisitos

### Funcionais
- **RF-001**: Durante a música, a interface fixa DEVE caber nos 10% de cima da tela.
- **RF-002**: O menu e a barra de reprodução DEVEM ter cerca de 3/4 do tamanho anterior.
- **RF-003**: A etiqueta DEVE refletir a fonte do som que está saindo da TV.
- **RF-004**: A tela "Próxima música" DEVE contar 5 segundos. Substitui a spec 011, RF-007. O tempo estimado da fila usa o mesmo valor.
- **RF-005**: O karaokê DEVE iniciar com a fila da TV em "Nunca". Substitui o padrão `auto` e a permanência após reinício da spec 002. A escolha vale até fechar o karaokê.
- **RF-006**: A tecla F DEVE seguir a ordem Nunca, Sempre, Quando mudar.
- **RF-007**: A TV NÃO DEVE mais cobrir os últimos 20 segundos do vídeo. Substitui essa parte da spec 005.
- **RF-008**: Um vídeo é de karaokê quando o título ou o canal diz (karaokê, videokê, Sing King, KaraFun). "Playback" e "instrumental" não contam, porque costumam vir sem letra.
- **RF-009**: A escolha geral de mostrar a letra NÃO DEVE mudar por causa de um karaokê.
- **RF-010**: Quando nem o canal nem a letra dizem quem é o artista, o servidor consulta o acervo de letras e guarda a resposta na música da fila.

## Critérios de sucesso
- **CS-001**: A interface fixa ocupa, em altura, menos de 100 px de uma tela de 1080 px (antes, até cerca de 300 px).

## Fora de escopo
- Analisar a imagem para achar letra em vídeos que não se dizem karaokê.
