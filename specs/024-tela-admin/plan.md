# Plano de implementação: Tela de admin

**Branch**: `claude/project-thread-ywtqvz` · **Spec**: [spec.md](./spec.md)

## Resumo
Uma página nova, `/admin`, em HTML, CSS e JavaScript puros, usa o mesmo Socket.IO. As configurações vão para um arquivo próprio, e um módulo de acesso decide quem pode o quê.

## Contexto técnico
- **Configurações**: `data/config.json`, com validação e valores iniciais em `src/settings.js`. O estilo da letra continua em `state.json`, porque o Controle do celular já o usa.
- **Acesso no computador**: o IP é deste computador, e os cabeçalhos `Host` e `Origin` são um endereço do Kajiokê. Só o IP não basta, porque um site qualquer aberto no computador da festa também chega por `localhost`.
- **PIN definido**: `scrypt` do Node com sal, em `data/admin.json`. O celular recebe um código aleatório ao acertar. Trocar o PIN apaga todos os códigos.
- **PIN sorteado**: sem `admin.json`, `crypto.randomInt` escolhe 4 números ao iniciar. Eles aparecem no terminal, junto dos endereços, e nunca vão para o disco. Celulares precisam digitar de novo depois que o Kajiokê reabre.
- **Tentativas**: contadas por IP, na memória.
- **Permissões**: cada evento do Socket.IO ganha um tipo (`free`, `skip`, `order`, `adjust`, `admin`, `local`). Uma função pura responde se aquele acesso pode.
- **Limite por pessoa**: `null` é sem limite. De 0 em diante, conta as músicas da pessoa que esperam na fila, ela ausente ou não. A que está tocando não conta.
- **Revezamento**: ao entrar, a música vai para depois das que têm rodada igual ou menor. A rodada é quantas a pessoa já cantou mais quantas já espera. A fila visível já fica na ordem certa, e o tempo de espera continua correto.
- **Menu**: a mesma lista de seções nos dois tamanhos. No computador fica fixa à esquerda. No celular vira um `<dialog>` lateral, que já fecha com Esc e prende o foco.
- **Volumes**: o inicial fica em `config.json`. Os ajustes ficam em `data/volumes.json`, por vídeo, com limite de 500 vídeos (saem os mais antigos). `mixFor(videoId)` junta os dois, e `mix:set` do Controle grava na música atual. Na primeira abertura, o volume gravado hoje vira o inicial.
- **Exemplo da TV**: um desenho em CSS com as opções de agora, sem abrir outra TV.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Sem conta nem servidor externo. O PIN fica no computador |
| II. Multiplataforma | ✔ | `node:crypto`, sem dependência nova |
| III. Zero atrito | ✔ | Quem canta não vê PIN. As regras iniciais são as de hoje |
| IV. TV vista de longe | ✔ | Nada obrigatório na TV |
| V. Plataformas | ✔ | Nada muda no player |
| VII. Testável e simples | ✔ | Configurações, permissões, PIN e revezamento em módulos puros |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/settings.js` (novo) | Configurações, valores iniciais, validação e gravação |
| `src/admin-access.js` (novo) | PIN, códigos de acesso, tentativas, permissões |
| `src/turns.js` (novo) | Limite por pessoa e revezamento |
| `src/stems-plan.js` | Junta o volume inicial com o ajuste da música |
| `src/state.js`, `src/queue-eta.js` | Volume por música, festa nova, regras da fila, contagem ajustável, fila da TV lembrada |
| `src/stems.js` | Apagar músicas preparadas, limite de espaço e modelo pelas configurações |
| `src/server.js` | `/admin`, eventos de admin, permissão em todos os eventos |
| `public/admin.html`, `admin.css`, `admin.js` (novos) | As cinco seções, no computador e no celular |
| `public/phone.js`, `public/tv.js` | Esconder o que só o admin pode, explicar recusas |

## Fases
1. Configurações, PIN e permissões. 2. Festa. 3. Som e modelos. 4. TV e Letra. 5. Rede e celular.
Cada fase pode ir num PR próprio e já funciona sozinha.

## Riscos
- **Rede sem HTTPS**: o PIN passa pela rede da festa sem criptografia. Protege de convidados curiosos, não de um ataque. A tela deve pedir para não usar a senha do banco ou do celular.
- **Esquecer um evento sem permissão**: um teste percorre todos os eventos do servidor e falha se algum não tiver tipo.
- **Tamanho**: é a maior das três. As fases permitem parar no meio com algo útil.
