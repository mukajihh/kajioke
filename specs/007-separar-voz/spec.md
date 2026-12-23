# Especificação: Separar voz e banda

**Branch**: `007-separar-voz` · **Status**: Em andamento · **Criada em**: 2026-12-08
**Depende de**: [001](../001-karaoke-mvp/spec.md), [006](../006-historico-readicionar/spec.md) · **Constituição**: 2.0.0 (II e V emendados)

Recurso **opcional**: sem as ferramentas instaladas, o karaokê funciona exatamente como antes.

## História 1: Cantar só com a banda (P1)
Quando uma música entra na fila, a central baixa o áudio e separa **voz** e **banda** em segundo plano.
Na hora de tocar, o vídeo do YouTube toca **mudo** e o som vem das duas faixas locais, em sincronia com o vídeo.
1. **Dado** que a separação terminou, **quando** a música toca, **então** o som sai das faixas locais com os volumes atuais de Voz e Banda.
2. **Dado** que a separação não terminou ou falhou, **então** a música toca com o áudio do YouTube, sem erro na tela. Se terminar no meio da música, a TV passa para as faixas sem parar.
3. **Dado** pausar, continuar, recomeçar ou pular, **então** as faixas acompanham o vídeo (desvio máximo de ~150 ms).
4. **Dado** um anúncio ou carregamento no player, **então** as faixas pausam e voltam junto com o vídeo.

## História 2: Ajustar voz e banda pelo celular (P1)
No bloco "Tocando agora" do celular há a linha **Som**: controles **Voz** e **Banda** (0 a 100%, de 10 em 10) e o botão **Voz guia**, que alterna a voz entre 0% e 25%.
1. **Dado** um ajuste no celular, **então** a TV aplica na hora e os outros celulares veem o novo valor.
2. Os volumes valem para as próximas músicas até alguém mudar. Padrão: Voz 0%, Banda 100%.
3. **Dado** que a música atual não tem faixas, **então** a linha mostra "Áudio original" e o motivo (separando 40%, falhou, recurso desligado).
4. A TV mostra o mesmo controle na barra que aparece ao mexer o mouse.

## História 3: Ver o status da separação na fila (P2)
Cada item da fila no celular e no painel da TV mostra: ⏳ aguardando, ⚙ separando (com %), 🎚 pronto, ⚠ falhou.

## Requisitos
- **RF-001**: Ao entrar na fila (inclusive `queue:readd`) e ao iniciar o servidor, cada vídeo da música atual e da fila entra numa fila de processamento com **1 tarefa por vez**, na ordem de tocar (a atual primeiro).
- **RF-002**: Download do áudio com `yt-dlp`, usando o Node do próprio servidor como runtime JS, convertido em WAV com `ffmpeg`.
- **RF-003**: Separação com `audio-separator` (BS-Roformer de voz) na GPU NVIDIA quando houver; na GPU dos Macs com Apple Silicon, MelBand Roformer em meia precisão; CPU como alternativa. Saída `vocals.ogg` e `instrumental.ogg`.
- **RF-004**: Cache em `data/stems/<videoId>/`. Vídeo repetido não é processado de novo. Limite de espaço (padrão 5 GB, `KARAOKE_STEMS_MAX_GB`), apagando os mais antigos que não estão na fila. O WAV baixado é apagado ao terminar.
- **RF-005**: `GET /stems/<videoId>/<vocals|instrumental>.ogg` serve as faixas com suporte a Range; id inválido → 404.
- **RF-006**: Evento `mix:set { vocals?, band? }` (0 a 1) → `player.mix`, persistido e difundido.
- **RF-007**: O estado difundido traz `stems: { enabled, reason?, items: { [videoId]: { status, progress?, error? } } }`, com status `queued | downloading | separating | ready | error`.
- **RF-008**: Ferramentas detectadas a partir de `.separador/config.json` (gerado por `npm run instalar-separacao`) ou variáveis `KARAOKE_YTDLP`, `KARAOKE_FFMPEG`, `KARAOKE_PYTHON`. Faltando alguma, `enabled: false` com o motivo.
- **RF-009**: Uma falha (vídeo bloqueado, sem rede, erro da GPU) marca só aquele vídeo como `error` e a fila de processamento segue. Uma nova tentativa acontece quando o vídeo é adicionado de novo.

### Ajuste (2026-12-08)
- **RF-010**: Se a música vai começar e a separação dela ainda está em andamento, a TV **espera** na tela "Próxima música" mostrando o andamento (barra e %), enquanto ela avança. Depois de 4 minutos sem nenhum avanço, toca a original e avisa. No celular, a linha Som mostra "A TV espera: separando voz 40%" e o botão **Tocar já com áudio original** (também na TV, com o mouse), que passa o item para áudio original (`queue:audio { id, separate: false }`) e faz a música começar na hora. Separação com erro não espera: a TV avisa e toca a original.
- **RF-011**: Quem adiciona escolhe: cada resultado da busca tem **+ Original** e **+ 🎚 Separado** (só aparecem os dois com a separação instalada). `queue:add { video, singer, separate }`. Só itens `separate` entram na fila de separação e tocam com as faixas; itens originais tocam com o áudio do YouTube mesmo que já haja faixas em cache. Na fila, o botão 🔊/🎚 de cada item troca o modo (`queue:audio { id, separate }`); no "Tocando agora", uma música original pode passar a separada (troca sozinha quando ficar pronta). "Cantar de novo" mantém o modo da vez anterior.

## Critérios de sucesso
- Numa música de 4 minutos, com a RTX 4080, as faixas ficam prontas em menos de 1 minuto e meio.
- Com Voz em 0%, a voz original fica praticamente inaudível.

## Fora de escopo
- Separar bateria, baixo etc. (só voz × banda). Mudar o tom. Processar o histórico inteiro de uma vez. Instalador gráfico.
