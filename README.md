# 🎤 Kajiokê

Transforma um computador ligado à TV numa central de karaokê. Os vídeos vêm do YouTube,
a letra aparece sincronizada na tela e qualquer pessoa no mesmo Wi-Fi monta a fila pelo celular.

- **TV**: toca o vídeo em tela cheia, mostra a letra sincronizada (via [LRCLIB](https://lrclib.net)), pintada palavra por palavra quando há esse tempo, o próximo cantor e um QR code para entrar.
- **Celular**: busca no YouTube (clipes oficiais primeiro, versões karaokê por último), entra na fila com seu nome, mostra quanto falta para a sua vez, arruma a fila e controla a TV (tempo, som, letra e tela).
- **Som**: sai pela saída de áudio padrão do computador. Ligue a caixa/mesa externa nela (P2, HDMI, óptica ou Bluetooth).
- Roda em **Windows, macOS e Linux**. Sem conta, sem chave de API, sem banco de dados.

## Instalar (sem programar)

Baixe o instalador do seu sistema na [página de versões](https://github.com/mukajihh/kajioke/releases/latest):

| Sistema | Arquivo | Como instalar |
|---|---|---|
| Windows 10/11 | `Kajioke-Setup-<versão>-x64.exe` | Abra e avance. Não precisa ser administrador. Cria **Kajiokê** no Menu Iniciar. |
| macOS | `Kajioke-<versão>-mac-arm64.dmg` (M1 em diante) ou `-mac-x64.dmg` (Intel) | Abra o `.dmg` e, na janela que aparece, arraste **Kajioke** para Aplicativos. Se a versão não tiver `.dmg`, baixe o `.zip` de mesmo nome, abra e arraste do mesmo jeito. |
| Linux | `Kajioke-<versão>-linux-x64.tar.gz` | `tar -xzf Kajioke-*.tar.gz && "Kajioke/instalar.sh"`. Aparece no menu de aplicativos. |
| Extensão (opcional) | `Kajioke-extensao-<versão>.zip` | Já vem no app. Baixe só se a TV fica aberta em outro computador: descompacte e carregue a pasta `extensao` na página de extensões do navegador, com o modo do desenvolvedor ligado. |

O app se chamava **Karaokê Central** até a versão 1.1.0, e os arquivos dela ainda começam com `KaraokeCentral-`.
**Atualização**: ao abrir, o Kajiokê procura a última versão publicada aqui, instala e abre já atualizado. Sem internet, ou se algo falhar, ele abre na versão que já tem, e se a nova não abrir a anterior volta sozinha. Dá para ver a versão, atualizar no meio da festa e desligar isso no admin > **Rede e acesso** (ou com `KARAOKE_ATUALIZAR=0`). Nada da festa é enviado. Vale a partir da versão seguinte à 1.3.0: até ela, instale à mão.

Atualizar mantém a fila, o histórico, as configurações e as faixas. No macOS, apague o **Karaoke Central** antigo de Aplicativos depois de instalar o novo.

Abra **Kajiokê**: uma janela de terminal mostra o endereço e o QR code, e a TV abre no navegador.
Para encerrar, feche essa janela. Abrir de novo com o karaokê já aberto só abre a TV.

- **Primeira vez no Windows**: se aparecer "O Windows protegeu o computador", clique em **Mais informações > Executar assim mesmo** (o instalador não é assinado).
- **Primeira vez no macOS**: se o app for bloqueado, clique nele com o botão direito > **Abrir** > **Abrir**. Se disser que está "danificado", rode no Terminal: `xattr -dr com.apple.quarantine "/Applications/Kajioke.app"`.
- **Celulares não conectam (Windows)**: Menu Iniciar > Kajiokê > **Liberar no firewall**.
- **Voz e banda separadas (opcional)**: Menu Iniciar > Kajiokê > **Instalar separação de voz** (no macOS, o arquivo de mesmo nome dentro do `.dmg` ou do `.zip`; no Linux, o item "instalar separação de voz" do menu).
- **Esconder os cards do fim dos vídeos (opcional)**: alguns canais põem sugestões de vídeos sobre os últimos segundos, na frente da letra. No Windows, marque a opção no instalador; no Linux, responda sim no fim da instalação; no macOS, abra o arquivo **Esconder os cards do YouTube**, dentro do `.dmg` ou do `.zip`. Depois, dá para ativar pelo atalho na tela inicial da TV, abaixo de **Começar**. O Kajiokê abre um passo a passo para o seu navegador e avisa quando ficou ativo. É uma vez só, no computador ligado na TV. No Chrome, no Edge e em outros baseados no Chromium é uma extensão, que só age na TV do Kajiokê e também centraliza a legenda do YouTube; no Safari é uma folha de estilo, que vale para todo o YouTube. Nada disso lê seus dados nem mexe nos anúncios. Pelo código, abra `/extensao` no endereço da TV.
- Os dados (fila, histórico, faixas separadas) ficam em `%APPDATA%\Karaoke Central` (Windows), `~/Library/Application Support/Karaoke Central` (macOS) ou `~/.local/share/karaoke-central` (Linux). Atualizar ou desinstalar não apaga.

## Requisitos (para rodar pelo código)

- [Node.js](https://nodejs.org) 20 ou mais recente
- Um navegador moderno no computador da TV (Chrome/Edge recomendados)
- Computador e celulares na mesma rede Wi-Fi

## Instalação e uso

```bash
git clone https://github.com/mukajihh/kajioke
cd kajioke
npm install
npm start
```

O terminal mostra o endereço para os celulares e um QR code:

```
🎤  Kajiokê rodando!
   TV (neste computador): http://localhost/tv
   Celulares:             http://kajioke.local
                          http://192.168.0.10
```

1. No computador da TV, abra `http://localhost/tv`, aperte **F11** (tela cheia) e clique em **Começar** (os navegadores só liberam som depois de um clique).
2. Nos celulares, leia o QR code da TV ou digite o endereço.
3. Busque a música, toque em **+**, depois em **Entrar na fila**, e cante!

### No celular

- **Cantar**: busca, quanto falta para a sua vez e o que já tocou hoje.
- **Fila**: arraste pelos pontinhos para mudar a ordem; toque numa música para cantar em seguida, trocar a letra ou o som, ou tirar da fila. A sua aparece destacada (vale o nome salvo no celular).
- **Ausente**: vai sair um pouco? Toque no seu nome, no alto de **Cantar**, ou numa música sua na fila, e em **Ficar ausente**. A fila passa direto por você, a TV esconde suas músicas e elas guardam o lugar até você tocar em **Voltar**.
- **Barra roxa**: a música que está na TV. Toque nela para abrir o Controle, com o tempo e as abas **Som**, **Letra** e **Tela**. O dono da festa pode deixar parte dela só para o admin.

### Admin

Abra `/admin` no endereço do Kajiokê. No computador da festa ele abre direto. No celular pede um **PIN de 4 números**, sorteado a cada abertura e mostrado na janela do Kajiokê. Para o PIN não mudar, defina um em **Rede e acesso**, no computador; se esquecer, é só definir outro.

- **Festa**: limite de músicas por pessoa, revezamento de quem canta, o que os convidados podem fazer, marcar alguém como ausente e começar uma festa nova.
- **TV** e **Letra**: fila na TV, contagem antes da música e aparência da letra, com um exemplo ao lado.
- **Som**: volumes iniciais, modelo que separa a banda, limite de espaço e apagar músicas preparadas. Um volume mudado durante a música fica guardado só nela.
- **Rede e acesso**: endereço, QR code, PIN e fechar o admin para celulares.

O PIN afasta convidados curiosos, mas passa pela rede sem criptografia: não use a senha do banco nem a do celular.

### Dicas

| Situação | O que fazer |
|---|---|
| A letra está adiantada/atrasada | No celular, Controle > **Letra** > **Mais cedo / Mais tarde** |
| Quero voltar, avançar ou ir para um trecho | No celular, arraste a barra ou use **−10 s / +10 s** no Controle. Na TV, mexa o mouse para ver a barra embaixo. Atalhos na TV: `←` `→` (10 s), `Espaço` (pausar/continuar), `Home` (recomeçar) |
| Letra pequena, ilegível ou no lugar errado | No celular, Controle > **Tela**; na TV, mexa o mouse e abra **Letra**: tamanho, faixa escura e lugar. Atalhos na TV: `+` `−` `S` `P` |
| Quero ver a fila na TV | Ela começa oculta, e a sua escolha fica guardada. Aperte `F` na TV, ou no celular: Controle > **Tela** > **Fila na TV** |
| O som está estranho | Veja a etiqueta no alto da TV: **Banda separada** (verde), **Áudio original** (neutra) ou o original no lugar da banda, com o motivo (amarela) |
| Quero a linha inteira amarela, sem pintar palavra por palavra | No celular, Controle > **Letra** > desligue **Pintar palavra por palavra**; na TV, mexa o mouse e abra **Letra** |
| O vídeo já tem letra na imagem | Em vídeos de karaokê, a letra do Kajiokê já começa escondida. Em outros vídeos: no celular, Controle > **Letra** > desligue **Mostrar a letra na TV** |
| "Letra não encontrada" | Só vale letra com a mesma duração do vídeo (até 1 s de diferença). Se o vídeo tiver legenda, ela entra no lugar; senão, use **Trocar** ou escolha outra versão |
| Quero a legenda do YouTube, ou em outro idioma | Controle > **Letra** > **Legenda do YouTube**; para o idioma, **Trocar**. Na TV, mexa o mouse e abra **Letra** |
| A letra é de outra música | Controle > **Letra** > **Trocar**, ou toque na música na fila > **Trocar a letra** |
| "Pulamos...: o dono do vídeo não deixa tocar fora do YouTube" | Alguns vídeos bloqueiam incorporação. Escolha outra versão |
| A busca falhou | Cole o link do vídeo do YouTube no campo de busca |
| Mudar a porta | `PORT=8080 npm start` (Windows PowerShell: `$env:PORT=8080; npm start`) |

### Escolher o endereço

Os celulares entram por `kajioke.local`. Para trocar o nome, clique no **lápis** ao lado do endereço
na tela de espera da TV (só aparece no próprio computador do karaokê) e digite outro: "Festa do João"
vira `festa-do-joao.local`. Vale na hora e continua valendo nas próximas vezes.

- O final `.local` é obrigatório: é ele que faz o nome funcionar no Wi-Fi sem mexer no roteador.
- Se o navegador fizer uma busca em vez de abrir, digite `http://` antes do nome.
- O karaokê usa a porta 80, que não aparece no endereço. Se ela estiver ocupada (ou no Linux, que costuma exigir permissão), usa a 3000 e o endereço vira `kajioke.local:3000`; vale o que a TV e o terminal mostrarem.
- O QR code usa o IP, porque alguns celulares (Android mais antigos) não abrem endereços `.local`. O IP também aparece embaixo do nome.
- **O IP abre, mas o nome não (Windows)**: rode **Liberar no firewall** de novo (ou `npm run liberar-rede`), que agora libera também o nome.

### O celular não conecta?

Não é preciso abrir portas no roteador: o celular e o computador estão na mesma rede, e quem
bloqueia é o firewall do computador. Ao iniciar, o karaokê avisa no terminal e na TV quando
detecta o problema mais comum.

1. **Windows com o Wi-Fi como rede Pública** (causa mais comum). Na primeira execução o Windows
   libera o Node só em redes Particulares. Resolva de um destes jeitos:
   - Configurações > Rede e Internet > Wi-Fi > (sua rede) > Perfil de rede: **Particular**; ou
   - `npm run liberar-rede`: libera só a porta do karaokê e o nome na rede (UDP 5353), só para a rede local
     (pede confirmação de administrador). Para desfazer: `npm run liberar-rede -- --remover`.
2. **Endereço errado**: use o endereço do Wi-Fi (geralmente `192.168.x.x`), não o de VPNs como Radmin/Hamachi (`26.x.x.x`).
3. **Wi-Fi de visitantes ou "isolamento de clientes"** ligado no roteador impede aparelhos de se verem. Use a rede principal.
4. **macOS**: aceite o aviso "Permitir conexões de entrada" do Node. **Linux**: libere a porta no `ufw`/`firewalld` (`npm run liberar-rede` mostra o comando).

### Letra japonesa e coreana em alfabeto ocidental

Letras em japonês e coreano aparecem na TV em alfabeto ocidental, com o original pequeno em cima da linha cantada.
A conversão é feita no próprio computador, e a leitura de alguns kanjis pode sair errada.
Para ver só o original, desligue a opção no celular (Controle, aba **Letra**).
A legenda do YouTube não é convertida.

### Voz e banda separadas (opcional)

Separa a voz original da banda de cada música da fila, para cantar só com o instrumental
ou com uma "voz guia" baixinha. O vídeo continua tocando pelo YouTube, mudo, e o som vem das
duas faixas, em sincronia. No celular, eles ficam no Controle, aba **Som** (Voz do artista, Voz guia, Banda e Tom);
na TV, no menu **Som** que aparece ao mexer o mouse (atalho da voz guia: `V`).
Quando a música toca no original (por escolha ou porque não deu para separar), a mesma aba e o mesmo menu
mostram o **Volume da música**, que funciona mesmo sem a separação instalada.

```bash
npm run instalar-separacao   # uma vez; depois reinicie com npm start
```

O instalador usa [yt-dlp](https://github.com/yt-dlp/yt-dlp), [ffmpeg](https://ffmpeg.org) e
[uv](https://docs.astral.sh/uv/) (no Windows instala com `winget`, no macOS baixa sozinho, sem Homebrew) e cria
um Python isolado em `.separador/` com [audio-separator](https://github.com/nomadkaraoke/python-audio-separator)
em versão fixa. Com placa NVIDIA, a separação usa a GPU: uma música de 4 minutos fica pronta
em menos de 1 minuto (em um Mac M4, uns 45 segundos; só com CPU, vários minutos). Ocupa de 1 a 5 GB.

- **Modelo**: vale para a festa toda, e o celular mostra só o tempo de preparo depois da primeira música. O padrão é o Rápido (UVR-MDX-NET Voc FT, 67 MB) nos Macs com Apple Silicon e o Detalhado (BS-Roformer, 639 MB) nos outros. Para trocar, abra o admin > **Som**. Lá também há o **Com coro**: sai a voz principal e ficam os vocais de apoio (913 MB, um pouco mais de 1 minuto por música em um Mac M4; sem placa de vídeo, vários minutos).
- A separação começa assim que a música entra na fila, uma por vez, na ordem de tocar. O andamento aparece na fila do celular ("preparando, 40%", "banda pronta").
- Se a vez chegar antes de terminar, a TV espera. **Tocar a original agora** começa sem esperar.
- **Tom**: com a música separada, os botões **− Tom +** (aba Som do celular e menu Som da TV) sobem ou descem voz e banda juntas, de meio em meio tom (cada toque muda 0,5; até 3 tons). O tom vale só para aquela música e volta junto no "Cantar de novo". Em vídeo original do YouTube o controle não aparece. A TV precisa estar aberta em `localhost` (o normal).
- **Nome do tom**: ao lado de "Tom" aparece o tom da gravação (ex.: "Lá menor"), identificado no próprio computador poucos segundos depois da separação. Ao mudar o tom, o nome acompanha ("Lá menor" vira "Si♭ menor" em +0,5). É uma estimativa: quando não há segurança, nada aparece.
- **Letra pela voz**: quando a letra só tem tempo por linha, o tempo de cada palavra é achado na voz separada e o amarelo passa a acompanhar o canto. Na primeira vez baixa um modelo de 1,2 GB ([MMS](https://github.com/facebookresearch/fairseq/tree/main/examples/mms), licença CC-BY-NC 4.0, uso não comercial). Se a voz não bater com a letra, a linha fica inteira em amarelo.
- As faixas ficam em `data/stems/` (até 5 GB; o limite muda no admin > **Som** ou em `KARAOKE_STEMS_MAX_GB`). Uso local da festa, nada é redistribuído.
- Sem o instalador, nada muda: o karaokê funciona como sempre.

### Modo quiosque (sem clique para iniciar)

Abra a TV com o Chrome/Edge liberando autoplay:

```bash
# Windows
start chrome --kiosk --autoplay-policy=no-user-gesture-required http://localhost/tv
# macOS
open -a "Google Chrome" --args --kiosk --autoplay-policy=no-user-gesture-required http://localhost/tv
# Linux
google-chrome --kiosk --autoplay-policy=no-user-gesture-required http://localhost/tv
```

## Desenvolvimento

```bash
npm run dev   # reinicia ao salvar
npm test      # testes (node:test)
```

A fila fica salva em `data/state.json` e volta depois de reiniciar (`KARAOKE_HOME` muda a pasta).
Na mesma pasta ficam `config.json` (configurações do admin), `volumes.json` (volume de cada música) e `admin.json` (resumo do PIN definido).

### Gerar os instaladores

```bash
npm run empacotar -- --os win --arch x64 --instalador      # Windows (precisa do Inno Setup 6)
npm run empacotar -- --os mac --arch arm64 --instalador    # macOS (rodar num Mac)
npm run empacotar -- --os linux --arch x64                 # Linux
```

Cada pacote leva o Node.js LTS oficial e o app, em `dist/`. Ao publicar uma tag `v*`, o GitHub Actions
gera os cinco pacotes e anexa na página da versão (`.github/workflows/release.yml`).

### Como este projeto é desenvolvido

Usamos **Spec-Driven Development** (estilo [GitHub Spec Kit](https://github.com/github/spec-kit)):

| Artefato | Papel |
|---|---|
| [`constitution.md`](.specify/memory/constitution.md) | Princípios inegociáveis |
| [`spec.md`](specs/001-karaoke-mvp/spec.md) | O quê e por quê (histórias, requisitos, critérios de sucesso) |
| [`plan.md`](specs/001-karaoke-mvp/plan.md) + [`research.md`](specs/001-karaoke-mvp/research.md) | Como, e por que dessas escolhas |
| [`data-model.md`](specs/001-karaoke-mvp/data-model.md), [`contracts/`](specs/001-karaoke-mvp/contracts/) | Modelo de dados e contratos HTTP/Socket |
| [`tasks.md`](specs/001-karaoke-mvp/tasks.md) | Tarefas, cada uma vira uma issue |
| [`quickstart.md`](specs/001-karaoke-mvp/quickstart.md) | Roteiro de validação manual |

Nova funcionalidade? Crie `specs/NNN-nome/` a partir de `.specify/templates/`, abra as issues e só então o código.

### Estrutura

```
src/server.js    servidor HTTP + Socket.IO
src/state.js     fila, player e persistência
src/away.js      quem está ausente e qual é a próxima música
src/turns.js     limite de músicas por pessoa e revezamento
src/settings.js  configurações da festa
src/volumes.js   volume guardado de cada música
src/admin-access.js  PIN do admin e permissão de cada pedido
src/update.js, src/updater.js  atualização: qual versão serve aqui, download, troca e volta
src/youtube.js   busca no YouTube (youtubei.js) e links colados
src/title.js     título curto para mostrar na tela
src/song-info.js artista, música e versão a partir do título do vídeo
src/lyrics.js    letras LRCLIB: busca por níveis, duração, LRC
src/captions.js  legenda do YouTube quando não há letra
src/romaji*.js   letra japonesa em alfabeto ocidental (kuromoji, em outra thread)
src/hangul.js    letra coreana em alfabeto ocidental
src/word-timing.js, src/lyrics-paint.js  tempo de cada palavra e pintura da linha
src/network.js   IPs locais e QR code
src/address*.js  nome na rede (kajioke.local, mDNS)
src/stems*.js    separação opcional de voz e banda (fila de tarefas, cache)
src/stem-models.js  modelos de separação e qual usar em cada computador
src/tone.js      tom da música (limites, passos e nome do tom original)
src/playback.js  ponto da música (avançar, voltar e barra)
scripts/         liberar a rede, instalar e rodar a separação
extensao/        extensão opcional do navegador que esconde os cards do fim do vídeo
public/          páginas da TV e do celular (HTML/CSS/JS puros)
test/            testes
```

## Créditos e limites

Vídeos tocam pelo player oficial do YouTube. Só o recurso opcional de voz e banda baixa o áudio das músicas da fila, para processar no próprio computador. Letras vêm do LRCLIB, um acervo aberto mantido pela comunidade.
Uso pessoal e doméstico.
