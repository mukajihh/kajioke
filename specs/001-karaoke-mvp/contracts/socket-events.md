# Contrato de eventos (Socket.IO)

Todo cliente, ao conectar, recebe `state` com o `AppState` completo. Toda mutação gera
um novo `state` para todos (o estado é pequeno, então enviamos tudo em vez de deltas).

## Cliente → servidor
| Evento | Payload | Quem envia |
|---|---|---|
| `hello` | `{ role: "tv" \| "phone" }` | todos |
| `queue:add` | `{ video: Video, singer: string }` → ack `{ ok, item?, error? }` | celular |
| `queue:readd` | `{ historyId, singer? }` → ack `{ ok, item?, error? }` (spec 006) | celular, TV |
| `queue:remove` | `{ id }` | celular |
| `queue:move` | `{ id, to: number }` | celular |
| `player:play` / `player:pause` | — | celular |
| `player:skip` | — | celular |
| `player:restart` | — | celular |
| `lyrics:offset` | `{ delta: number }` | celular |
| `lyrics:toggle` | — | celular |
| `lyrics:style` | `{ size?: delta, shadow?: 'toggle'\|bool, position?: 'bottom'\|'center'\|'toggle' }` → ack `{ ok, style }` (spec 005) | celular, TV |
| `queuePanel:cycle` | — → ack `{ ok, mode }` (spec 002) | celular, TV (tecla F) |
| `address:rename` | `{ name }` → ack `{ ok, url?, error? }` (spec 010) | TV no próprio computador |
| `lyrics:set` | `{ itemId, lyricsId \| null }` | celular |
| `tone:set` | `{ id, step: number }` ou `{ id, tone: number }` (semitons, −6 a +6) → ack `{ ok, tone?, error? }` (spec 009) | celular, TV |
| `tv:tone-error` | `{ itemId }`: a TV não consegue mudar o tom; volta a 0 (spec 009) | TV principal |
| `tv:ended` | `{ itemId }` | TV principal |
| `tv:error` | `{ itemId, code }` | TV principal |
| `tv:progress` | `{ itemId, position, status }` | TV principal |

## Servidor → cliente
| Evento | Payload |
|---|---|
| `state` | `AppState` + `{ tvPrimary: boolean }` para a TV |
| `toast` | `{ message, kind: "info" \| "error" }` |
| `address:changed` | — recarregar `/api/info` (spec 010) |
| `player:command` | `{ action: "play" \| "pause" \| "restart" }` (só TVs) |

## Regras
- `tv:ended`/`tv:error` só são aceitos se `itemId` for o item atual (evita pulo duplo com duas TVs).
- Apenas a TV principal (primeira conectada) envia `tv:*`; se ela sair, a próxima assume.
