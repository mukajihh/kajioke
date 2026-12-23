# Plano de implementação: Novo visual do celular e da TV

**Branch**: `claude/project-thread-smapvp` · **Spec**: [spec.md](./spec.md)

## Resumo
Reescrever HTML e CSS das duas telas sobre uma base comum (`theme.css`, fontes, ícones), mantendo a comunicação com o servidor. Só um evento novo (`queuePanel:set`).

## Contexto técnico
- **Base comum**: `public/theme.css` guarda cores, fontes, ícones e o título pintado. As telas não repetem valores.
- **Fontes**: Barlow (corpo), Barlow Condensed (títulos e números) e Barlow Semi Condensed (letra), em `.woff2` dentro de `public/fonts/` (licença OFL junto). Pesos usados apenas, latim e latim estendido.
- **Ícones**: um arquivo `public/icons.svg` com símbolos do Lucide (licença ISC), usados com `<use>`. No lugar de emojis e setas, que mudam de aparência em cada aparelho.
- **Título pintado**: gradiente com corte seco em `background-clip: text`, controlado por `--p`. Num elemento em linha, o gradiente segue de uma linha para a outra.
- **Painéis do celular**: `<dialog>` nativo (foco preso, Esc e voltar fecham). O aviso rápido usa `popover` para ficar acima deles.
- **Lógica nova** em `src/`, servida ao navegador: `queue-eta.js` (minha vez, tempo da fila inteira) e `title.js` (título sem "Clipe Oficial" e afins, e música separada do artista, só para exibir).
- **TV em pixels do desenho**: `--u` vale 1 px do quadro de 1920×1080 e escala pela menor dimensão da tela.
- `phone.js` e `tv.js` passam a ser módulos, para importar a lógica de `src/` sem variáveis globais.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Fontes e ícones empacotados |
| II. Multiplataforma | ✔ | Nenhuma dependência nova em `package.json` |
| III. Zero atrito | ✔ | 2 toques para entrar na fila; ajustes em até 3 |
| IV. TV vista de longe | ✔ | Letra maior que a atual; controles só com o mouse |
| V. Plataformas | ✔ | Player oficial intocado |
| VI. Especificação antes de código | ✔ | Esta spec |
| VII. Testável e simples | ✔ | Cálculos em `src/` com testes; sem build step |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `public/theme.css`, `public/fonts/`, `public/icons.svg` | Novos: base visual comum |
| `public/index.html`, `phone.css`, `phone.js` | Abas Cantar e Fila, barra roxa, Controle e painéis |
| `public/tv.html`, `tv.css`, `tv.js` | Telas da TV, menu do mouse e barra |
| `public/shared.js` | Ícones, andamento da separação, balão da barra |
| `src/queue-eta.js`, `src/title.js` | Minha vez, tempo da fila, título curto |
| `src/state.js`, `src/server.js` | `queuePanel:set`, arquivos servidos |

## Riscos
- **Reescrita grande de uma vez**: o contrato com o servidor não muda e cada função antiga é conferida no navegador.
- **Tempo estimado erra** quando a música espera a separação ou alguém pausa: por isso o texto diz "cerca de".
- **Letra maior** faz linhas longas encolherem mais (ajuste automático que já existe).
