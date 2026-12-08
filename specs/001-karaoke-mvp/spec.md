# Especificação: Karaokê Central (MVP)

**Branch**: `001-karaoke-mvp` · **Status**: Implementada (aguardando validação manual) · **Criada em**: 2026-12-07

## Contexto

Um computador ligado à TV (vídeo) e a uma caixa de som externa (áudio) vira a central
do karaokê. Os vídeos vêm do catálogo do YouTube. Os convidados, no celular e na mesma
rede Wi-Fi, abrem uma página para ver a fila e adicionar músicas. A letra aparece na TV,
sincronizada com a música.

## Cenários de uso e testes

### História 1: Enfileirar uma música pelo celular (Prioridade: P1)

Um convidado abre o endereço mostrado na TV, digita o nome da música, escolhe um vídeo
da lista, informa seu nome e a música entra no fim da fila.

**Por que essa prioridade**: sem isso não existe karaokê compartilhado.
**Teste independente**: com o servidor rodando, abrir `http://IP:PORTA` no celular,
buscar "evidências", adicionar; a fila mostra o item em todos os aparelhos conectados.

**Critérios de aceite**:
1. **Dado** o servidor rodando, **quando** o celular abre o endereço da TV, **então** vê a fila atual sem precisar de cadastro.
2. **Dado** uma busca por texto, **quando** os resultados chegam, **então** cada item mostra miniatura, título, canal e duração.
3. **Dado** um resultado escolhido, **quando** o convidado toca em "Adicionar", **então** o item aparece no fim da fila em até 1 s em todos os aparelhos.
4. **Dado** que o convidado já informou o nome uma vez, **quando** adicionar outra música, **então** o nome é lembrado no aparelho.

### História 2: Tocar a fila na TV (Prioridade: P1)

A página da TV toca o primeiro item da fila em tela cheia e avança sozinha ao fim de cada
vídeo. Entre músicas mostra quem é o próximo cantor.

**Teste independente**: abrir `/tv`, clicar uma vez em "Começar"; com 2 itens na fila o
primeiro toca e o segundo começa automaticamente ao término.

**Critérios de aceite**:
1. **Dado** a fila vazia, **quando** a TV está aberta, **então** mostra o QR code e o endereço para entrar.
2. **Dado** um item na fila e nada tocando, **então** ele começa a tocar automaticamente.
3. **Dado** um vídeo que não permite incorporação ou falha, **então** a TV pula para o próximo e avisa os celulares.
4. **Dado** o fim de um vídeo, **então** a TV mostra uma tela de "Próximo: [música] — [cantor]" por alguns segundos e toca o próximo.

### História 3: Letra sincronizada na tela (Prioridade: P1)

Ao entrar uma música na fila, o sistema procura a letra sincronizada (LRC) num repositório
aberto. Durante a reprodução, a TV mostra a linha atual em destaque e a próxima abaixo.

**Teste independente**: adicionar uma música popular; na TV a linha destacada muda junto
com o canto.

**Critérios de aceite**:
1. **Dado** uma letra sincronizada encontrada, **então** a linha atual é destacada no tempo certo (tolerância ajustável).
2. **Dado** que a letra está adiantada/atrasada, **quando** alguém ajusta o atraso pelo celular (±0,5 s), **então** a TV aplica na hora.
3. **Dado** um vídeo de karaokê que já tem letra no próprio vídeo, **quando** alguém desliga a letra, **então** a sobreposição some.
4. **Dado** que só existe letra sem tempo, **então** a TV mostra a letra estática rolando lentamente; se não houver nenhuma, a TV não mostra nada.
5. **Dado** que a letra encontrada está errada, **quando** alguém busca outra pelo celular, **então** pode trocar a letra do item.

### História 4: Controlar a festa pelo celular (Prioridade: P2)

Qualquer pessoa pode pausar, continuar, pular a música atual, remover itens e reordenar a fila.

**Critérios de aceite**:
1. **Dado** uma música tocando, **quando** alguém toca em "Pular", **então** a TV passa para a próxima.
2. **Dado** um item na fila, **quando** alguém o move para cima/baixo ou remove, **então** todos os aparelhos refletem a mudança.

### História 5: Sobreviver a reinícios (Prioridade: P3)

Se o servidor for reiniciado, a fila volta como estava.

### Casos de borda
- Celular perde a conexão: reconecta sozinho e recebe o estado completo.
- Duas TVs abertas: ambas mostram o mesmo vídeo; apenas uma deveria controlar o avanço (a primeira conectada é a "principal").
- Busca no YouTube falha (rede ou mudança na API): o celular mostra erro claro e permite colar um link do YouTube.
- Título do vídeo cheio de ruído ("KARAOKÊ", "(Versão Playback)"): o sistema limpa antes de buscar a letra.
- Mesma música adicionada duas vezes seguidas: permitido, mas o celular avisa.

## Requisitos

### Funcionais
- **RF-001**: O sistema DEVE servir uma página para celulares e outra para a TV na rede local.
- **RF-002**: O sistema DEVE mostrar, ao iniciar, o endereço de rede local e um QR code.
- **RF-003**: O sistema DEVE buscar vídeos no YouTube sem exigir chave de API, priorizando versões karaokê (opção desligável). *Alterado pela [spec 004](../004-busca-clipes-oficiais/spec.md): clipes oficiais primeiro, karaokê por último.*
- **RF-004**: O sistema DEVE aceitar um link ou ID de vídeo do YouTube colado diretamente.
- **RF-005**: O sistema DEVE manter uma fila única, compartilhada em tempo real entre todos os aparelhos.
- **RF-006**: O sistema DEVE tocar os vídeos pelo player incorporado oficial do YouTube.
- **RF-007**: O sistema DEVE buscar letras sincronizadas no LRCLIB e exibi-las na TV em sincronia com o tempo do vídeo.
- **RF-008**: O sistema DEVE permitir ajustar o atraso da letra, ligá-la/desligá-la e trocar por outra candidata.
- **RF-009**: O sistema DEVE permitir pausar, continuar, pular, remover e reordenar.
- **RF-010**: O sistema DEVE persistir a fila em disco local.
- **RF-011**: O sistema DEVE rodar em Windows, macOS e Linux com Node.js LTS.

### Entidades-chave
- **Item da fila**: vídeo (id, título, canal, duração, miniatura), cantor, letra associada, momento de entrada.
- **Letra**: origem, artista, música, linhas com tempo, texto puro.
- **Estado do player**: item atual, tocando/pausado, posição, atraso da letra, letra visível.

## Critérios de sucesso
- **CS-001**: Um convidado novo consegue adicionar uma música em menos de 30 s a partir do QR code.
- **CS-002**: Mudanças na fila aparecem em todos os aparelhos em menos de 1 s na rede local.
- **CS-003**: Para as 50 músicas mais cantadas no Brasil, ao menos 70% recebem letra sincronizada automaticamente.
- **CS-004**: A festa roda 4 h seguidas sem reiniciar o servidor.

## Fora de escopo (MVP)
- Contas, autenticação, permissões por papel (admin vs. convidado).
- Pontuação/avaliação de afinação, microfone pelo celular.
- Download de vídeos, modo offline de vídeo, remoção de voz.
- Acesso pela internet (fora da rede local).

## Questões em aberto
- Fila "justa" (alternar cantores) deve ser o padrão? → decidido: não no MVP, vira issue futura.
- Proteger os controles com PIN? → não no MVP; ambiente é de confiança.
