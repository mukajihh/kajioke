# Plano de implementação: Endereço personalizado para os celulares

**Branch**: `claude/project-thread-n0uckp` · **Spec**: [spec.md](./spec.md)

## Resumo
`src/address-name.js` tem a lógica pura (normalizar o nome, decidir e montar respostas mDNS).
`src/address.js` tem o serviço: um socket mDNS por interface de rede, checagem de conflito, anúncio,
troca e persistência em `data/endereco.json`. A TV ganha o botão ✎ na tela de espera.

## Decisões
- **`multicast-dns`** (MIT, JavaScript puro): convive com o serviço mDNS do próprio sistema na porta 5353.
- **Um socket por interface**: com VPN ligada (Radmin, Hamachi), um socket único poderia responder pela rede errada. Cada um só responde a quem está na sua sub-rede.
- **Consultas "legadas"** (porta de origem diferente de 5353): a resposta vai direto para quem perguntou, repetindo id e pergunta (RFC 6762, 6.7).
- **NSEC junto da resposta**: avisa que não há IPv6, para o celular não ficar esperando um AAAA.
- **QR com IP**: funciona em qualquer celular; o nome é para quem digita.
- **Porta 80 com volta para a 3000** (`src/port.js`): Windows e macOS deixam usar a 80 sem administrador; no Linux comum cai na 3000.
- **Arquivo próprio** em vez do `state.json`: é configuração do computador, não da festa.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✅ | Só rede local |
| II. Multiplataforma | ✅ | Dependência JavaScript pura, sem binários |
| III. Zero atrito | ✅ | Nome fácil de ditar; o QR continua igual |
| IV. TV vista de longe | ✅ | O botão ✎ é opcional e fica só na tela de espera |
| VII. Testável | ✅ | Lógica pura separada do socket |

## Mudanças
| Arquivo | Mudança |
|---|---|
| `src/address-name.js` | nome, sub-rede e pacotes mDNS (puro) |
| `src/address.js` | `AddressService` |
| `src/network.js` | `localAddresses()` também devolve a máscara; URL sem `:80` |
| `src/port.js` | escolha da porta e detecção de karaokê já aberto |
| `scripts/iniciar.js` | abre a TV na porta que foi usada |
| `src/server.js` | `/api/info`, evento `address:rename`, terminal |
| `public/tv.*` | nome, IP de reserva e edição |
| `scripts/liberar-rede.js` | regras das portas 80 e 3000 e da UDP 5353 |

## Riscos
- Android antigo não resolve `.local`: o IP e o QR continuam na tela.
- Quem já rodou "Liberar no firewall" precisa rodar de novo para liberar o nome.
