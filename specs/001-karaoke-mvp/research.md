# Pesquisa e decisões: Karaokê Central (MVP)

Cada decisão segue o formato Decisão / Justificativa / Alternativas consideradas.

## R1. Linguagem e runtime
- **Decisão**: Node.js 20+ (LTS), ES Modules.
- **Justificativa**: roda igual em Windows/macOS/Linux, um único runtime para servidor e front, ecossistema maduro para WebSocket. Atende Princípio II.
- **Alternativas**: Python (FastAPI + websockets) — também viável, mas exigiria duas linguagens (front em JS de qualquer forma). Electron — empacotamento pesado, desnecessário pois a TV pode usar o navegador.

## R2. Comunicação em tempo real
- **Decisão**: Socket.IO 4.
- **Justificativa**: reconexão automática, fallback, broadcast simples, cliente servido pelo próprio servidor (sem CDN, funciona sem internet).
- **Alternativas**: WebSocket puro (`ws`) — exigiria reimplementar reconexão; SSE + POST — mais simples, porém dois canais.

## R3. Busca no YouTube
- **Decisão**: `youtubei.js` (cliente da API interna InnerTube) no servidor, com acréscimo opcional de "karaoke" à busca.
- **Justificativa**: sem chave de API, sem cota diária, mantido ativamente. Atende Princípio III.
- **Alternativas**: YouTube Data API v3 — exige chave e cota de 100 buscas/dia no plano gratuito; `ytsr` — sem manutenção. **Risco**: mudanças do YouTube podem quebrar a biblioteca; mitigação: atualizar dependência e aceitar link colado (RF-004).

## R4. Reprodução
- **Decisão**: YouTube IFrame Player API na página `/tv`, aberta em um navegador em tela cheia.
- **Justificativa**: forma oficial e permitida de tocar vídeos (Princípio V); dá `getCurrentTime()` para sincronizar a letra; o áudio sai pela saída padrão do sistema, ligada à caixa externa.
- **Alternativas**: baixar com yt-dlp + mpv — melhor controle, mas viola Princípio V e II (binários nativos).
- **Limitações conhecidas**: alguns vídeos bloqueiam incorporação (erros 101/150) → pular automaticamente. Navegadores bloqueiam autoplay com som sem gesto → um clique em "Começar" ao abrir a TV, ou iniciar o Chrome com `--autoplay-policy=no-user-gesture-required`.

## R5. Letras sincronizadas
- **Decisão**: LRCLIB (`https://lrclib.net/api`), endpoints `/search` e `/get/{id}`.
- **Justificativa**: gratuito, sem chave, licença aberta, grande acervo com LRC sincronizado, inclui catálogo brasileiro.
- **Alternativas**: Musixmatch (exige chave/contrato), NetEase/QQ (catálogo asiático, APIs não oficiais), arquivos `.lrc` locais (pode ser adicionado depois como fonte extra).
- **Estratégia de correspondência**: limpar o título do vídeo (remover "karaokê", "playback", parênteses etc.), separar "Artista - Música", consultar o LRCLIB e pontuar candidatos por presença de LRC sincronizado, semelhança de título/artista e proximidade de duração.
- **Sincronia**: vídeos de karaokê têm introduções de tamanho variado, então o atraso é ajustável em tempo real pelo celular.

## R6. Persistência
- **Decisão**: arquivo JSON em `data/state.json`, gravado com debounce.
- **Justificativa**: zero dependências nativas (SQLite exigiria binário). Volume de dados mínimo.

## R7. Front-end
- **Decisão**: HTML/CSS/JS puros em `public/`, sem build.
- **Justificativa**: Princípio VII; páginas pequenas.

## R8. Descoberta na rede
- **Decisão**: o servidor escuta em `0.0.0.0`, lista os IPv4 locais e gera um QR code (`qrcode`) exibido no terminal e na TV.
- **Alternativa futura**: mDNS (`karaoke.local`) — fica como issue.
