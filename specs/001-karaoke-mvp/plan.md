# Plano de implementação: Karaokê Central (MVP)

**Branch**: `001-karaoke-mvp` · **Spec**: [spec.md](./spec.md) · **Data**: 2026-12-07

## Resumo

Servidor Node.js na rede local que serve duas páginas (TV e celular), mantém a fila em
memória com persistência em JSON e sincroniza tudo via Socket.IO. A TV toca vídeos pelo
IFrame Player do YouTube e sobrepõe letras LRC obtidas no LRCLIB, sincronizadas com
`player.getCurrentTime()`. Decisões detalhadas em [research.md](./research.md).

## Contexto técnico

| Item | Escolha |
|---|---|
| Linguagem/versão | JavaScript (ES Modules), Node.js ≥ 20 |
| Dependências | express 5, socket.io 4, youtubei.js, qrcode |
| Armazenamento | `data/state.json` |
| Testes | `node:test` + `node:assert` (sem dependências) |
| Plataforma alvo | Windows, macOS, Linux; navegador Chromium/Firefox/Safari recente |
| Tipo de projeto | Aplicação web local (servidor + 2 páginas estáticas) |
| Metas de desempenho | broadcast < 1 s na LAN; busca < 3 s |
| Restrições | sem build, sem binários nativos, sem chave de API |
| Escala | 1 TV, até ~30 celulares |

## Verificação da Constituição

| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✅ | Tudo no computador; internet só para YouTube e LRCLIB |
| II. Multiplataforma | ✅ | Só JS puro; scripts npm sem comandos de shell específicos |
| III. Zero atrito | ✅ | QR code, nome lembrado em `localStorage`, adicionar em 2 toques |
| IV. TV de longe | ✅ | Letra em fonte ≥ 4vh, contraste alto; um clique inicial |
| V. Respeito às plataformas | ✅ | IFrame oficial; nada de download |
| VI. Spec antes de código | ✅ | Este diretório |
| VII. Testável e simples | ✅ | `queue.js`, `lyrics.js` puros e testados |

## Estrutura do projeto

```
src/
  server.js      # Express + Socket.IO, wiring, inicialização
  state.js       # Store: fila, player, persistência (lógica pura + save)
  youtube.js     # busca e resolução de links (youtubei.js)
  lyrics.js      # limpeza de títulos, parser LRC, busca/pontuação LRCLIB
  network.js     # IPs locais e QR code
public/
  index.html, phone.js, phone.css   # celular
  tv.html, tv.js, tv.css            # TV
  common.css
test/
  lyrics.test.js, state.test.js, youtube.test.js
data/            # gerado em tempo de execução (gitignored)
```

## Fases

1. **Fundação** — esqueleto do servidor, estado e persistência, testes de unidade.
2. **Busca e fila (H1)** — rota de busca, eventos de fila, página do celular.
3. **TV (H2)** — player IFrame, avanço automático, tela de espera com QR, tratamento de erro.
4. **Letras (H3)** — busca automática ao enfileirar, sobreposição sincronizada, ajuste de atraso, troca manual.
5. **Controles (H4)** — play/pause/pular/reiniciar, reordenar e remover.
6. **Persistência (H5)** e acabamento — README, guia de uso, CI.

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| YouTube muda a API interna e quebra a busca | Alto | Atualizar `youtubei.js`; aceitar link colado |
| Vídeo não permite incorporação | Médio | Pular automaticamente e avisar |
| Letra com tempo diferente do vídeo karaokê | Médio | Ajuste de atraso em tempo real; troca de letra |
| Firewall do Windows bloqueia a porta | Médio | Documentar no README a liberação na primeira execução |
| Autoplay bloqueado | Baixo | Botão "Começar" na TV |
