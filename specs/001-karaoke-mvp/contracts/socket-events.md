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
| `player:play` / `player:pause` | — | celular, TV |
| `player:skip` | — | celular, TV |
| `player:restart` | — | celular, TV |
| `player:seek` | `{ id, to: segundos }` ou `{ id, delta: segundos }` → ack `{ ok, position?, error? }` (spec 011) | celular, TV |
| `lyrics:offset` | `{ delta: number }` | celular |
| `lyrics:toggle` | — | celular |
| `lyrics:style` | `{ size?: delta, shadow?: 'toggle'\|bool, position?: 'bottom'\|'center'\|'toggle', byWord?: 'toggle'\|bool }` → ack `{ ok, style }` (spec 005, 015) | celular, TV |
| `queuePanel:set` | `{ mode: 'auto' \| 'pinned' \| 'hidden' }` → ack `{ ok, mode?, error? }` (spec 012) | celular, TV |
| `queuePanel:cycle` | — → ack `{ ok, mode }` (spec 002) | TV (tecla F) |
| `address:rename` | `{ name }` → ack `{ ok, url?, error? }` (spec 010) | TV no próprio computador |
| `lyrics:set` | `{ itemId, lyricsId \| null }` | celular |
| `tone:set` | `{ id, step: number }` ou `{ id, tone: number }` (semitons, −6 a +6) → ack `{ ok, tone?, error? }` (spec 009) | celular, TV |
| `tv:tone-error` | `{ itemId }`: a TV não consegue mudar o tom; volta a 0 (spec 009) | TV principal |
| `tv:ended` | `{ itemId }` | TV principal |
| `tv:error` | `{ itemId, code }` | TV principal |
| `tv:progress` | `{ itemId, position, duration, status }`, a cada segundo | TV principal |

## Servidor → cliente
| Evento | Payload |
|---|---|
| `state` | `AppState` + `{ tvPrimary: boolean }` para a TV |
| `toast` | `{ message, kind: "info" \| "error" }` |
| `address:changed` | — recarregar `/api/info` (spec 010) |
| `player:command` | `{ action: "play" \| "pause" \| "restart" }` ou `{ action: "seek", itemId, position }` (só TVs) |
| `player:position` | `{ itemId, position, duration }`, a cada segundo e a cada mudança de ponto (só celulares, spec 011) |

## Regras
- `tv:ended`/`tv:error` só são aceitos se `itemId` for o item atual (evita pulo duplo com duas TVs).
- Apenas a TV principal (primeira conectada) envia `tv:*`; se ela sair, a próxima assume.
