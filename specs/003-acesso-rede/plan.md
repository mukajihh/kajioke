# Plano de implementação: Garantir acesso dos celulares na rede local

**Branch**: `003-acesso-rede` · **Spec**: [spec.md](./spec.md)

## Resumo
`src/netcheck.js` consulta `Get-NetConnectionProfile` (PowerShell, saída JSON, `NetworkCategory`
numérico, então não depende do idioma do Windows) e cruza com a interface do IP principal.
A análise é uma função pura testada. `scripts/liberar-rede.js` monta o comando
`New-NetFirewallRule` e o executa elevado com `Start-Process -Verb RunAs`.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✅ | Nada de rede externa |
| II. Multiplataforma | ✅ | Checagem só no Windows; macOS/Linux recebem orientação |
| III. Zero atrito | ✅ | Diagnóstico automático; correção em 1 comando |
| VII. Testável | ✅ | `analyzeProfiles` e `firewallCommand` puros |

## Mudanças
| Arquivo | Mudança |
|---|---|
| `src/netcheck.js` | `analyzeProfiles()`, `checkNetwork()` (Windows, timeout 4 s, falha silenciosa) |
| `src/network.js` | `localAddresses()` também devolve o nome da interface |
| `src/server.js` | roda a checagem ao iniciar; aviso no terminal e em `/api/info` |
| `public/tv.*` | faixa de aviso na tela de espera |
| `scripts/liberar-rede.js` | cria/remove a regra elevada; orientação em macOS/Linux |
| `package.json` | script `liberar-rede` |
| `README.md` | seção "O celular não conecta" |
