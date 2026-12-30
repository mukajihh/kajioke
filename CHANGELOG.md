# Kajiokê 1.3.0

Baixe o arquivo do seu sistema abaixo, instale por cima da versão anterior e abra **Kajiokê**.
A fila, o histórico e as músicas separadas continuam. No macOS, se você vem da 1.1.0 ou anterior, apague depois o app antigo, **Karaoke Central**, da pasta Aplicativos.

| Sistema | Arquivo |
|---|---|
| Windows 10/11 (64 bits) | `Kajioke-Setup-1.3.0-x64.exe` |
| macOS (Apple Silicon, M1 em diante) | `Kajioke-1.3.0-mac-arm64.zip` |
| macOS (Intel) | `Kajioke-1.3.0-mac-x64.zip` |
| Linux (64 bits) | `Kajioke-1.3.0-linux-x64.tar.gz` (ou `-arm64`) |
| Extensão do navegador (opcional) | `Kajioke-extensao-1.3.0.zip`: já vem no app; baixe só se a TV fica aberta em outro computador |

Os instaladores não são assinados digitalmente: na primeira vez, o Windows pode mostrar
"O Windows protegeu o computador" (clique em **Mais informações > Executar assim mesmo**) e o macOS
pode bloquear o app (clique com o botão direito no app > **Abrir**). Veja o README.

## O que mudou desde a 1.2.2

### TV
- **Tela mais discreta**: música, artista, quem canta e a próxima pessoa ficam numa faixa só, no alto. O menu e a barra ficaram menores.
- **Origem do som**: uma etiqueta mostra **Banda separada**, **Áudio original** ou por que o original está no lugar da banda.
- **Fila oculta**: a TV abre sempre sem a fila. Aperte `F` para mostrar.
- **Contagem**: a espera antes de cada música voltou para 5 segundos.
- **Vídeo até o fim**: a TV não cobre mais os últimos segundos. Os cards de sugestão do YouTube podem aparecer nesse trecho; a extensão abaixo os esconde.

### Letra
- **Busca mais precisa**: procura por artista, música, versão e show, e só aceita letra com até 1 segundo de diferença do vídeo. Por isso, mais músicas podem ficar como "letra não encontrada". As letras já guardadas no histórico não mudam.
- **Legenda do YouTube**: entra quando não há letra e o vídeo tem legenda. Dá para ligar e desligar no celular e na TV, e escolher o idioma no celular.
- **Vídeos de karaokê**: a letra do Kajiokê começa escondida, porque a do vídeo já está na imagem. Ligar vale só para aquela música.
- **Duração**: aparece na fila, no histórico e na troca de letra, para comparar com o vídeo.

### Som
- **Tom**: o ajuste que mantém a banda junto do vídeo não acelera nem freia mais a música em até 4%; agora fica em no máximo 1%. A primeira mudança de tom depois de abrir a TV ainda pode causar um pulo curto. Medido com vídeo simulado, ainda não com músicas reais.

### Celular
- **Safari do iPhone**: correções para os ícones e fundos coloridos que sumiam, para o contorno amarelo ao tocar e para o título cortado do Controle.

### Extensão opcional do navegador
- **O que faz**: esconde na TV os cards do fim dos vídeos e deixa a legenda do YouTube no centro e mais alta. Não mexe nos anúncios.
- **Como ativar**: pela opção do instalador ou pelo atalho na tela inicial da TV. O Kajiokê abre um passo a passo para o seu navegador.
- **Chrome**: testada. O **Edge** usa a mesma extensão, mas ainda não foi testado.
- **Safari**: usa uma folha de estilo, ainda não testada com vídeo real. Ela esconde os cards em todo o YouTube, não só na TV, e não muda a legenda.
