# Especificação: Versão 1.0 (MVP) com instaladores

**Branch**: `008-instaladores` · **Status**: Em andamento · **Criada em**: 2026-12-08
**Depende de**: [001](../001-karaoke-mvp/spec.md) a [007](../007-separar-voz/spec.md)

## História 1: Instalar e abrir sem terminal nem Node (P1)
Quem não programa baixa um arquivo da página de versões do GitHub, instala e abre o karaokê
por um ícone, como qualquer programa.
1. **Windows**: `KaraokeCentral-Setup-1.0.0-x64.exe` instala (sem precisar de administrador) e cria o atalho **Karaokê Central** no Menu Iniciar e, se quiser, na Área de Trabalho. Desinstala por Configurações > Aplicativos.
2. **macOS**: `KaraokeCentral-1.0.0-mac-<arm64|x64>.dmg` com o app **Karaokê Central** para arrastar para Aplicativos.
   Ao abrir, a janela mostra o app, uma seta e a pasta Aplicativos lado a lado, e embaixo os itens opcionais. O `.zip` continua na versão como alternativa.
3. **Linux**: `KaraokeCentral-1.0.0-linux-x64.tar.gz` com `instalar.sh`, que copia para `~/.local/share` e cria o atalho no menu de aplicativos.
4. **Dado** o atalho, **quando** a pessoa abre, **então** aparece uma janela de terminal com o endereço e o QR code, e a TV abre no navegador padrão em `http://localhost:3000/tv`.
5. **Dado** que o karaokê já está aberto, **quando** a pessoa abre o atalho de novo, **então** só abre a TV no navegador (não sobe um segundo servidor).
6. Fechar a janela do terminal encerra o karaokê.

## História 2: Dados e separação de voz fora da pasta do programa (P1)
1. A fila, o histórico e as faixas separadas ficam na pasta do usuário, não na pasta do programa:
   Windows `%APPDATA%\Karaoke Central`, macOS `~/Library/Application Support/Karaoke Central`, Linux `~/.local/share/karaoke-central`. Reinstalar ou atualizar não apaga nada.
2. O recurso opcional de voz e banda (spec 007) tem um atalho próprio, **Instalar separação de voz**, que roda o mesmo instalador de `npm run instalar-separacao` e coloca o Python e o modelo na pasta do usuário.

## História 3: Gerar os instaladores (P2)
1. `npm run empacotar -- --os win|mac|linux --arch x64|arm64` gera a pasta do app com o Node embutido em `dist/`.
2. No Windows, com o Inno Setup instalado, `npm run empacotar -- --os win --instalador` gera o `.exe`.
3. Ao publicar uma tag `v*`, o GitHub Actions gera os instaladores dos três sistemas e anexa na página da versão. O `.dmg` é anexado depois, por um runner de macOS; se ele falhar, a versão já saiu com o `.zip`.

## Requisitos
- **RF-001**: Variável `KARAOKE_HOME` define a pasta de dados (`data/`, `.separador/`). Sem ela, o comportamento de desenvolvimento continua igual (pasta do projeto).
- **RF-002**: `scripts/iniciar.js` (o que os atalhos chamam): se `KARAOKE_HOME` não estiver definido e o app estiver empacotado, usa a pasta do usuário do sistema; se a porta já responde, só abre a TV; senão sobe o servidor e abre a TV quando ele estiver pronto (`KARAOKE_ABRIR_TV=0` desliga).
- **RF-003**: O pacote leva o Node.js LTS oficial do sistema/arquitetura, o app e só as dependências de produção. Nada de compilação nativa.
- **RF-004**: Versão do app 1.0.0, exibida no terminal ao iniciar.

## Fora de escopo
- Assinatura digital (Windows SmartScreen e macOS Gatekeeper vão avisar na primeira vez; o README explica como liberar).
- Atualização automática. Ícone na bandeja. Instalador gráfico da separação de voz.
