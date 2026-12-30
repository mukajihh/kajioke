# Especificação: Busca de letra por versão e legenda do YouTube

**Branch**: `claude/project-thread-lrysvi` · **Status**: Em validação · **Criada em**: 2026-12-30
**Depende de**: [001](../001-karaoke-mvp/spec.md), [012](../012-novo-visual/spec.md), [015](../015-letra-pintada/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: A letra certa para a gravação do vídeo (Prioridade: P1)
Quem canta uma versão ao vivo, acústica ou de karaokê vê a letra daquela gravação, ou nenhuma.

**Por que essa prioridade**: letra de outra gravação fica fora do tempo e atrapalha mais do que ajuda.
**Teste independente**: colocar na fila versões diferentes da mesma música e comparar a duração da letra com a do vídeo.
**Critérios de aceite**:
1. **Dado** o vídeo "Artista - Música (Ao Vivo em São Paulo)", **quando** ele entra na fila, **então** a busca tenta artista, música, versão e lugar; depois sem o lugar; depois sem a versão; por fim, só o nome da música.
2. **Dado** que uma letra da mesma música tem a duração do vídeo, com até 1 s de diferença, **quando** a busca a encontra, **então** ela é usada, mesmo que seja de outra versão.
3. **Dado** que nenhuma letra tem a duração do vídeo, **quando** a busca termina, **então** a música fica com "letra não encontrada".

### História 2: Legenda do YouTube quando falta a letra (Prioridade: P1)
**Teste independente**: tocar um vídeo com legenda e sem letra no LRCLIB.
**Critérios de aceite**:
1. **Dado** um vídeo com legenda e sem letra encontrada, **quando** ele toca, **então** a legenda do YouTube aparece sozinha.
2. **Dado** um vídeo com legenda, **quando** ligo "Legenda do YouTube" no celular ou na TV, **então** ela entra no lugar da letra; **quando** desligo, a letra volta.
3. **Dado** um vídeo com legenda em vários idiomas, **quando** abro "Trocar a letra", **então** posso escolher o idioma.
4. **Dado** que escolhi "Cantar sem letra", **quando** a música toca, **então** a legenda não aparece.

### História 3: Comparar durações (Prioridade: P2)
**Critérios de aceite**:
1. **Dado** músicas na fila ou no histórico, **quando** olho a lista no celular ou na TV, **então** vejo a duração na miniatura.
2. **Dado** que abri "Trocar a letra", **quando** a lista aparece, **então** vejo no topo a música atual (nome, artista e duração do vídeo) e, em cada letra, a duração, com destaque nas que são iguais à do vídeo.

### Casos de borda
- "Live" no nome da música (Live Forever, Long Live) não é versão.
- "DVD" no título indica gravação ao vivo.
- Remix, lo-fi ou versão acelerada com a mesma duração não serve, a não ser que o vídeo também seja.
- Vídeo que entrou por link não traz a duração: ela vem do YouTube ou, se a consulta falhar, da TV quando ele tocar. A busca espera por ela.
- Título sem artista: o canal é só um palpite. Se o artista do canal não tiver a letra, ela só vale quando todas as candidatas são do mesmo artista ou têm o mesmo texto.
- Vídeo de karaokê: a legenda não entra sozinha, porque a letra já está na imagem e ela ficaria por cima. Além disso, sem voz a automática sai errada (nos testes, "Cheia de Manias" veio em hindi). Em playback ou instrumental, que costumam vir sem letra na imagem, só a automática fica de fora. Dá para ligar à mão.
- O LRCLIB falhou em uma das buscas: as outras continuam. Se nada for encontrado, o resultado é "erro", não "não encontrada".
- "Cantar de novo" procura outra vez a letra que não tinha sido encontrada. Letras que já estavam no histórico são mantidas.

## Requisitos

### Funcionais
- **RF-001**: O sistema DEVE extrair do título e do canal: artista, música, versão (normal, ao vivo, acústica ou karaokê) e a gravação (lugar, ano ou nome do show).
- **RF-002**: A busca DEVE ir da combinação mais específica para a mais genérica e parar na primeira letra sincronizada que servir.
- **RF-003**: Uma letra só DEVE ser usada se for da mesma música e do mesmo artista e se a duração diferir em até 1 s da do vídeo.
- **RF-004**: Entre letras que servem, a ordem DEVE ser: sincronizada, mesma gravação, mesma versão, duração mais próxima, tempo por palavra.
- **RF-005**: Sem letra encontrada, a legenda do YouTube DEVE ser ligada sozinha se existir, menos em vídeo de karaokê.
- **RF-006**: Sem escolha da pessoa, a legenda DEVE ser a do idioma cantado, que o YouTube indica pela legenda automática. Sem essa indicação: inglês se houver mais de 3 idiomas, senão português, senão a primeira.
- **RF-007**: Celular e TV DEVEM permitir ligar e desligar a legenda; o celular também escolhe o idioma.
- **RF-009**: As listas de músicas e a troca de letra DEVEM mostrar a duração do vídeo; a troca de letra também mostra a de cada letra.
- **RF-008**: A escolha de uma pessoa DEVE valer mais que a busca automática.

### Entidades-chave
- **Legenda** (`item.captions`): `{ lang, name, auto, original }`. Ausente = ainda não se sabe; lista vazia = o vídeo não tem.
- **Origem escolhida** (`item.lyricsSource`): `lyrics`, `youtube` ou `none` (cantar sem letra). Ausente = automático.

## Critérios de sucesso
- **CS-001**: Nenhuma letra escolhida sozinha tem mais de 1 s de diferença do vídeo.
- **CS-002**: Pelo menos 80% dos áudios oficiais testados continuam com letra.

## Fora de escopo
- Baixar o texto da legenda para pintar palavra por palavra. Ajustar o atraso da legenda. Trocar sozinho letras já guardadas no histórico.
