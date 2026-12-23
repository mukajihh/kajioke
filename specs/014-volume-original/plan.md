# Plano de implementação: Volume da música original

**Branch**: `claude/project-thread-kcuvtd` · **Spec**: [spec.md](./spec.md)

## Resumo
```
aba Som / menu Som → mix:set { original: 0 a 1 } → player.mix.original → TV: player.setVolume(0 a 100)
```

## Contexto técnico
- `mix` já tem padrão, limites, persistência e evento (`mix:set`): basta um campo novo, sem contrato novo.
- A TV confere o volume no mesmo ciclo de 200 ms que cuida das faixas e só chama [`setVolume`](https://developers.google.com/youtube/iframe_api_reference#setVolume) quando [`getVolume`](https://developers.google.com/youtube/iframe_api_reference#getVolume) difere. Assim o volume que o YouTube guarda no navegador não prevalece.
- Mudo e volume são independentes no player: com voz e banda, o vídeo segue mudo.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Nada sai do computador |
| II. Multiplataforma | ✔ | Funciona sem a separação instalada |
| III. Zero atrito | ✔ | Abrir o Controle e arrastar |
| IV. TV vista de longe | ✔ | Só no menu do mouse |
| V. Plataformas | ✔ | Usa o volume da API oficial do player |
| VII. Testável e simples | ✔ | Limites em `src/stems-plan.js`, com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/stems-plan.js` | `original` no mix |
| `public/tv.*` | Volume no player e no menu Som |
| `public/index.html`, `public/phone.js` | Controle na aba Som |

## Riscos
- O volume vale para as próximas músicas: quem deixar baixo ouve a seguinte baixa também. É a mesma regra de voz e banda, e o valor aparece na aba.
