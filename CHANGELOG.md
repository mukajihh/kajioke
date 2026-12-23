# Kajiokê 1.2.2

Baixe o arquivo do seu sistema abaixo, instale por cima da versão anterior e abra **Kajiokê**.
A fila, o histórico e as músicas separadas continuam. No macOS, se você vem da 1.1.0 ou anterior, apague depois o app antigo, **Karaoke Central**, da pasta Aplicativos.

| Sistema | Arquivo |
|---|---|
| Windows 10/11 (64 bits) | `Kajioke-Setup-1.2.2-x64.exe` |
| macOS (Apple Silicon, M1 em diante) | `Kajioke-1.2.2-mac-arm64.zip` |
| macOS (Intel) | `Kajioke-1.2.2-mac-x64.zip` |
| Linux (64 bits) | `Kajioke-1.2.2-linux-x64.tar.gz` (ou `-arm64`) |

Os instaladores não são assinados digitalmente: na primeira vez, o Windows pode mostrar
"O Windows protegeu o computador" (clique em **Mais informações > Executar assim mesmo**) e o macOS
pode bloquear o app (clique com o botão direito no app > **Abrir**). Veja o README.

## O que mudou desde a 1.2.1
- **Voz e banda no macOS**: a separação chegava a 100% e a TV tocava a música original, porque o ffmpeg do Homebrew não grava em Vorbis. O app agora grava as faixas sem depender dele.
- **Separação mais rápida nos Macs com Apple Silicon**: em um M4, uma música de 3:30 fica pronta em cerca de 2 minutos (eram mais de 5). Na primeira música, o app baixa um modelo novo de 913 MB.
- **Instalador da separação no macOS**: não precisa mais do Homebrew nem das ferramentas de desenvolvedor da Apple.
- **Espera na TV**: a TV espera enquanto a separação avança e avisa quando algo falha. A barra não para mais em 100% antes da hora.
- **Safari**: o clique em **Começar** libera o som da banda.
- **Letra pintada**: a instalação da separação inclui um componente que faltava para acompanhar a voz.

Se você já usa a separação de voz, rode **Instalar separação de voz** de novo para receber esse componente.
