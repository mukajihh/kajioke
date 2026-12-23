# Contrato HTTP

Base: `http://<ip-local>:<porta>` (padrão 80; 3000 se a 80 não estiver disponível). Respostas JSON; erros `{ "error": string }`.

| Método | Rota | Descrição | Resposta 200 |
|---|---|---|---|
| GET | `/` | página do celular | HTML |
| GET | `/tv` | página da TV | HTML |
| GET | `/api/info` | endereços de rede e QR code | `{ urls: string[], qr: string (data URL), warnings: string[], friendlyUrl: string \| null, name, nameError: string \| null, canRename: boolean }` (spec 010) |
| GET | `/api/state` | estado completo | `AppState` |
| GET | `/api/search?q=&karaoke=1` | busca no YouTube | `{ results: Video[] }` |
| GET | `/api/video?url=` | resolve link/ID colado | `{ video: Video }` |
| GET | `/api/lyrics/search?q=` | candidatos no LRCLIB | `{ results: [{id, artist, track, album, duration, synced}] }` |

Códigos: `400` parâmetro inválido, `502` falha no YouTube/LRCLIB.
