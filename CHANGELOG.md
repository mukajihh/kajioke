# Kajiokê 1.4.0

Baixe o arquivo do seu sistema abaixo, instale por cima da versão anterior e abra **Kajiokê**.
**É a última vez que você precisa instalar à mão**: a partir desta versão, o Kajiokê se atualiza sozinho ao abrir.
A fila, o histórico e as músicas separadas continuam. No macOS, se você vem da 1.1.0 ou anterior, apague depois o app antigo, **Karaoke Central**, da pasta Aplicativos.

| Sistema | Arquivo |
|---|---|
| Windows 10/11 (64 bits) | `Kajioke-Setup-1.4.0-x64.exe` |
| macOS (Apple Silicon, M1 em diante) | `Kajioke-1.4.0-mac-arm64.dmg` (ou `.zip`) |
| macOS (Intel) | `Kajioke-1.4.0-mac-x64.dmg` (ou `.zip`) |
| Linux (64 bits) | `Kajioke-1.4.0-linux-x64.tar.gz` (ou `-arm64`) |
| Extensão do navegador (opcional) | `Kajioke-extensao-1.4.0.zip`: já vem no app; baixe só se a TV fica aberta em outro computador |

Os instaladores não são assinados digitalmente: na primeira vez, o Windows pode mostrar
"O Windows protegeu o computador" (clique em **Mais informações > Executar assim mesmo**) e o macOS
pode bloquear o app (clique com o botão direito no app > **Abrir**). Veja o README.

## O que mudou desde a 1.3.0

### Atualização automática
- **Ao abrir**: o Kajiokê procura a última versão, instala e abre já atualizado. Sem internet ou com qualquer falha, abre na versão que já tem. Se a nova não abrir, a anterior volta sozinha.
- **No admin**, em **Rede e acesso**: ver a versão, atualizar no meio da festa e desligar isso. Nada da festa é enviado.
- **Windows**: a troca acontece numa segunda janela, e a primeira fecha.

### Tela de admin
- Abra `/admin` no endereço do Kajiokê. No computador da festa abre direto; no celular pede um PIN de 4 números, sorteado a cada abertura e mostrado na janela do Kajiokê. Dá para definir um PIN fixo.
- **Festa**: limite de músicas por pessoa, revezamento, o que os convidados podem fazer e começar uma festa nova. As regras iniciais são as de sempre.
- **TV e Letra**: as opções com um exemplo ao lado, e a contagem antes da música agora pode mudar. A escolha da fila na TV fica guardada.
- **Som**: volumes iniciais, modelo de separação, limite de espaço e apagar músicas preparadas. O volume mudado durante uma música passa a valer só para ela.

### Fila
- **Ausente**: vai sair um pouco? Toque no seu nome ou numa música sua e em **Ficar ausente**. A fila passa direto por você e as suas músicas guardam o lugar.

### Som
- **Com coro**: um modelo que tira só a voz principal e deixa os vocais de apoio. Escolha no admin. Se você já tinha a separação instalada, abra **Instalar separação de voz** de novo antes.
- **Mais rápido no Mac**: em Apple Silicon, o padrão passa a ser o modelo Rápido. Num M4, uma música de 4 minutos fica pronta em uns 45 segundos.
- O celular mostra quanto tempo leva o preparo, depois da primeira música.

### Letra
- **Japonês e coreano**: a letra aparece também em alfabeto ocidental.

### Instalação
- **macOS**: o `.dmg` abre uma janela de arrastar para Aplicativos. Ele entra nesta página alguns minutos depois dos outros arquivos.
- **Linux**: o comando `karaoke-central` voltou a funcionar no terminal.
