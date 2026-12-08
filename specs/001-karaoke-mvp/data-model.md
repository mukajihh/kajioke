# Modelo de dados: Karaokê Central (MVP)

## Video (resultado de busca)
| Campo | Tipo | Regra |
|---|---|---|
| videoId | string | 11 caracteres `[A-Za-z0-9_-]` |
| title | string | obrigatório |
| channel | string | |
| duration | number (s) | > 0 |
| durationText | string | ex. `4:12` |
| thumbnail | string (URL) | `https://i.ytimg.com/vi/{id}/mqdefault.jpg` |

## Lyrics
| Campo | Tipo | Regra |
|---|---|---|
| id | number | id no LRCLIB |
| artist, track | string | |
| duration | number (s) | |
| synced | `{ t: number, text: string }[]` | ordenado por `t` |
| plain | string | texto sem tempo |

`lyricsStatus` do item: `pending` → `found` \| `plain` \| `none` \| `error`.

## QueueItem
| Campo | Tipo | Regra |
|---|---|---|
| id | string | UUID gerado no servidor |
| video | Video | |
| singer | string | 1–30 caracteres, padrão "Alguém" |
| addedAt | number (ms) | |
| lyricsStatus | enum | ver acima |
| lyrics | Lyrics \| null | |

## PlayerState
| Campo | Tipo | Regra |
|---|---|---|
| current | QueueItem \| null | item tocando (já removido da fila) |
| status | `idle` \| `playing` \| `paused` | |
| position | number (s) | reportado pela TV ~1×/s |
| lyricsOffset | number (s) | −10 a +10, passo 0,5; reinicia a cada música |
| showLyrics | boolean | padrão `true` |
| queuePanel | `auto` \| `pinned` \| `hidden` | painel da fila na TV, padrão `auto` (spec 002) |

## AppState (persistido)
```json
{ "queue": [QueueItem], "player": PlayerState, "history": [QueueItem] }
```
`history` guarda as últimas 50 músicas tocadas.

## Transições do player
```
idle --(item na fila)--> playing
playing --(pause)--> paused --(play)--> playing
playing|paused --(fim | skip | erro)--> próximo item ? playing : idle
```
