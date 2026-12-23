# Plano de implementação: Nome Kajiokê

**Branch**: `claude/project-thread-r4seur` · **Spec**: [spec.md](./spec.md)

## Resumo
Troca do nome visível. Os identificadores internos ficam com o nome antigo, com um comentário no código.

## Contexto técnico
- **Windows**: o mesmo `AppId` faz o instalador atualizar a versão antiga, na mesma pasta. `UsePreviousGroup=no` e `[InstallDelete]` trocam os atalhos.
- **Dados**: `src/paths.js` não muda de pasta, então não há migração.
- **Endereço**: muda só `DEFAULT_NAME` (`src/address-name.js`). O nome só é gravado quando alguém o troca, então quem usa o padrão passa para o novo.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I a V | ✔ | Só o nome muda |
| VII. Testável e simples | ✔ | `test/paths.test.js` já garante a pasta de dados antiga |

## Riscos
- A atualização no Windows só pode ser confirmada instalando por cima da 1.1.0.
