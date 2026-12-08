# Plano de implementação: Busca prioriza clipes oficiais

**Branch**: `004-busca-clipes-oficiais` · **Spec**: [spec.md](./spec.md)

## Resumo
`searchVideos` passa a fazer duas buscas em paralelo no youtubei.js (termo puro e termo +
"karaoke"), junta sem duplicar e ordena com funções puras: `classifyVideo` decide o grupo
pelo título, pelo canal e pelo selo de artista verificado; `rankResults` ordena por grupo
mantendo a relevância do YouTube. A opção "Só karaokê" mantém o comportamento antigo.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✅ | Mesma fonte (YouTube), sem chave |
| III. Zero atrito | ✅ | Melhor resultado no topo; nenhum toque a mais |
| V. Respeito às plataformas | ✅ | Clipes tocam pelo player oficial |
| VII. Testável | ✅ | `classifyVideo` e `rankResults` puros, com testes |

## Mudanças
| Arquivo | Mudança |
|---|---|
| `src/youtube.js` | `toResult` guarda `officialArtist`; `classifyVideo`, `rankResults`; busca dupla |
| `src/server.js` | `karaoke=1` liga "Só karaokê"; padrão é a busca mista |
| `public/index.html`, `public/phone.js` | opção desmarcada por padrão; etiquetas "Oficial"/"Karaokê" |
| `test/youtube.test.js` | testes de classificação e ordenação |
| `README.md` | descrição da busca |
