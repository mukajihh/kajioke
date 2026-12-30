# Plano de implementação: Vídeo sem os cards do YouTube

**Branch**: `claude/project-thread-vlzvuk` · **Spec**: [spec.md](./spec.md)

## Resumo
Uma extensão só com uma folha de estilo esconde `.ytp-ce-element` e `.ytmCreatorEndscreenElement` (player novo) dentro do player. O instalador copia a pasta e guia a ativação.

## Contexto técnico
- O player é de outro site: o CSS e o JavaScript da TV não chegam a ele, e a API não tem opção para desligar a tela final. Uma extensão chega.
- A TV abre o player com o parâmetro `kajioke=1`, que o YouTube mantém no endereço e ignora. O `include_globs` da extensão só vale com ele, sem depender do endereço da rede local.
- Nove formas de abrir o player foram testadas no Mac. Só `youtube-nocookie.com` veio sem cards, mas esse endereço não deve reconhecer a conta com YouTube Premium e poderia trazer anúncios; por isso ficou de fora.
- A página `/extensao` roda no mesmo navegador em que a TV abre, então não é preciso adivinhar qual é. A `key` do manifesto fixa o identificador da extensão, e a página percebe a ativação ao carregar o ícone dela.
- No Windows e no Linux, os navegadores Chromium ignoram `chrome://extensions` vindo de outro programa: a pessoa cola o endereço. No macOS, o Kajiokê abre a página.
- No Safari, a folha de estilo de Ajustes > Avançado vale também dentro do player, mas em todos os sites.
- A cópia vai para a pasta de dados do usuário: no macOS, o conteúdo do `.app` não aparece no seletor do Chrome, e a atualização apaga a pasta do app.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Sem rede e sem dados |
| II. Multiplataforma | ✔ | Chrome e Edge nos três sistemas; Safari no macOS |
| III. Zero atrito | ✔ | Opcional, só no computador da TV |
| V. Plataformas | ✔ | O vídeo toca no player oficial e os anúncios ficam; só a tela final do canal é escondida, por escolha de quem usa |
| VII. Testável e simples | ✔ | `src/extension.js` com testes; sem build |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `extensao/` | Manifesto, folha de estilo e ícone |
| `src/extension.js`, `src/browser.js` | Cópia, abertura da pasta, navegador e detecção |
| `public/extensao.*`, `src/server.js`, `scripts/iniciar.js` | Passo a passo e `--extensao` |
| `public/tv.js` | Marca `kajioke: 1` no player |
| `instaladores/*`, `scripts/empacotar.js` | Opção no Windows e atalhos nos três sistemas |

## Riscos
- O nome interno dos cards não é documentado e pode mudar: basta corrigir uma linha; a cópia se atualiza quando o Kajiokê novo abre, e o Chrome a lê ao ser reaberto.
- Extensão carregada de pasta exige o "Modo do desenvolvedor" ligado, e o Chrome pode avisar sobre isso ao abrir. Publicar na loja evitaria.
