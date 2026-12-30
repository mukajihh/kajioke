# Especificação: Congelar as músicas de uma pessoa

**Branch**: `claude/project-thread-ywtqvz` · **Status**: Rascunho · **Criada em**: 2026-12-30
**Depende de**: [001](../001-karaoke-mvp/spec.md), [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0
**Desenho**: [celular, opções](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=1-626), [celular, fila](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=28-2407), [celular, Cantar](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=28-2632), [TV](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=29-91), [regras](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=29-171)

## Cenários de uso e testes

### História 1: Sair um pouco sem perder o lugar (Prioridade: P1)
Quem vai ao banheiro ou atender o telefone congela as próprias músicas no celular. A fila passa direto por essa pessoa até ela voltar.

**Por que essa prioridade**: hoje a música começa sem ninguém no microfone, ou a pessoa precisa tirá-la da fila e perde o lugar.
**Teste independente**: com três pessoas na fila, congelar a primeira e pular a música atual.
**Critérios de aceite**:
1. **Dado** que a próxima da fila é a Ana e ela se congelou, **quando** a música atual acaba, **então** toca a da pessoa seguinte e a da Ana continua onde estava.
2. **Dado** que a vez da Ana passou, **quando** ela volta, **então** a música dela é a próxima.
3. **Dado** que me congelei, **então** a tela Cantar e a Fila mostram "Congeladas" e o botão de voltar, a um toque.
4. **Dado** que me congelei enquanto canto, **então** a música atual vai até o fim e só as próximas ficam congeladas.

### História 2: A TV só mostra quem vai cantar (Prioridade: P1)
**Teste independente**: congelar alguém e olhar a fila, a próxima pessoa e a contagem na TV.
**Critérios de aceite**:
1. **Dado** alguém congelado, **então** as músicas dessa pessoa não aparecem em nenhuma tela da TV, nem no número de músicas na fila.
2. **Dado** o mesmo caso, **então** elas aparecem no celular, com a etiqueta "Congelada" no lugar do tempo de espera.
3. **Dado** alguém congelado, **então** o tempo de espera dos outros não conta as músicas dessa pessoa.

### História 3: Todos congelados (Prioridade: P2)
1. **Dado** que todos da fila estão congelados, **quando** a música atual acaba, **então** a TV fica na tela de espera.
2. **Dado** a TV na espera por esse motivo, **quando** alguém volta ou uma pessoa não congelada coloca uma música, **então** essa música começa sozinha.

### Casos de borda
- Duas pessoas com o mesmo nome são a mesma para a fila, como já acontece em "Sua vez". Congelar uma congela a outra.
- Coloquei uma música enquanto estou congelado: ela entra congelada.
- A última música da pessoa saiu da fila: ela deixa de estar congelada, para não ficar presa sem perceber.
- Troquei meu nome no celular: as músicas com o nome antigo continuam congeladas, e o admin pode descongelar.
- O Kajiokê reiniciou: quem estava congelado continua congelado.

## Requisitos

### Funcionais
- **RF-001**: O sistema DEVE guardar quem está congelado pelo nome, com a mesma comparação de `sameSinger` (sem diferenciar maiúsculas e acentos).
- **RF-002**: Ao escolher a próxima música, o sistema DEVE usar a primeira de quem não está congelado, sem mudar a ordem das outras. Vale no fim da música, ao pular, em erro do vídeo e ao iniciar.
- **RF-003**: Congelar NÃO DEVE interromper a música atual.
- **RF-004**: O celular DEVE oferecer congelar e voltar só para o nome da própria pessoa.
- **RF-005**: A própria pessoa DEVE poder voltar mesmo se foi o admin que a congelou.
- **RF-006**: A TV NÃO DEVE mostrar músicas congeladas. O celular DEVE mostrar.
- **RF-007**: O tempo de espera DEVE desconsiderar as músicas congeladas.
- **RF-008**: A separação de voz DEVE preparar as músicas congeladas por último.
- **RF-009**: A lista de congelados DEVE ser gravada com a fila.

### Entidades-chave
- **Congelado**: nome de quem canta e desde quando.

## Critérios de sucesso
- **CS-001**: Congelar leva no máximo 3 toques a partir da Fila. Voltar leva 1 toque.
- **CS-002**: Em nenhum caminho de avanço da fila uma música congelada começa a tocar.

## Fora de escopo
- Congelar outra pessoa pelo admin: a tela fica na [spec 024](../024-tela-admin/spec.md), usando o que esta spec cria.
- Impedir que alguém use o nome de outra pessoa. O Kajiokê não tem cadastro (Constituição, III).
- Descongelar sozinho depois de um tempo.
