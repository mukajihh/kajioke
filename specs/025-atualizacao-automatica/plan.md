# Plano de implementação: Atualização automática

**Branch**: `claude/project-thread-ywtqvz` · **Spec**: [spec.md](./spec.md)

## Resumo
`scripts/iniciar.js`, que todos os atalhos já chamam, consulta a API pública do GitHub antes de subir o servidor. Se houver versão nova, baixa o pacote do sistema, confere e entrega a troca a um processo separado, que reabre o app.

## Contexto técnico
- O repositório é público, então `GET /repos/mukajihh/kajioke/releases/latest` funciona sem senha. Essa rota já ignora rascunhos e pré-lançamentos. O limite sem conta é de 60 consultas por hora por rede.
- Cada arquivo da publicação já traz `digest` com o SHA-256. Os pacotes têm de 29 a 54 MB.
- O `.dmg` do Mac é anexado depois, por outro job. O atualizador usa o `.zip`, que sai com a versão.
- Arquivos baixados pelo próprio app não devem receber a marca de quarentena do navegador. Falta confirmar no Mac e no Windows (T007).

| Sistema | Pacote | Troca |
|---|---|---|
| Windows | `Kajioke-Setup-<v>-x64.exe` | Instalador em modo silencioso, depois que o app fecha, porque o `node.exe` em uso não pode ser trocado |
| Mac | `Kajioke-<v>-mac-<arch>.zip` | Renomeia o `Kajioke.app` atual, põe o novo no lugar e apaga o antigo quando o novo responder |
| Linux | `Kajioke-<v>-linux-<arch>.tar.gz` | A mesma troca de pastas em `~/.local/share/karaoke-central-app`, mantendo os atalhos |

- **Voltar atrás**: o processo de troca espera `/api/info` responder com a versão nova por até 60 s. Se não responder, restaura a anterior e anota a versão recusada em `data/atualizacao.json`. No Windows, guarda uma cópia da pasta antes de rodar o instalador.
- **Janela**: no Mac e no Linux, o próprio processo troca as pastas, abre a versão nova na mesma janela do terminal e espera ela fechar. No Windows, abre uma segunda janela, porque o `node.exe` em uso não pode ser trocado, e a primeira fecha.
- **Pelo admin**: o download acontece com a festa andando. Depois o servidor grava a fila, para e faz a mesma troca. O PIN sorteado e os acessos dos celulares passam para a versão nova pelo ambiente do processo, que não aparece na lista de processos, e nunca vão para o disco.
- **Tempo**: consulta com limite de 3 s. Download com limite de 2 min antes de abrir a TV, e depois ele continua por trás.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Emenda 2.1.0: consulta de versão que dá para desligar e sem dados da festa. Sem internet, tudo continua |
| II. Multiplataforma | ✔ | Só Node.js e ferramentas do sistema (`tar`, `ditto`, o próprio instalador) |
| III. Zero atrito | ✔ | Nenhum clique |
| IV. TV vista de longe | ✔ | Nada novo na TV |
| V. Plataformas | ✔ | Nada muda |
| VII. Testável e simples | ✔ | Comparar versões, escolher o arquivo e decidir ficam em `src/update.js` com testes |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `.specify/memory/constitution.md` | Emenda ao princípio I, em PR próprio (2.1.0) |
| `src/update.js` (novo) | Comparar versões, escolher o pacote, decidir se atualiza |
| `src/updater.js` (novo) | Baixar, conferir, trocar, reabrir e voltar atrás |
| `scripts/atualizar.js` (novo) | A troca no Windows, numa cópia do Node fora do app |
| `scripts/ensaiar-atualizacao.js`, `.github/workflows/atualizacao.yml` (novos) | Ensaio com o pacote de verdade nos três sistemas |
| `scripts/iniciar.js` | Consulta antes de subir o servidor |
| `public/admin.*`, `src/settings.js` | Versão instalada, procurar, atualizar com confirmação e opção de desligar |

## Fases
1. Emenda. 2. Consulta e download. 3. Troca em cada sistema. 4. Admin. 5. Teste com uma versão real.

## Riscos
- **Segurança**: quem conseguir publicar no repositório consegue instalar programa nos computadores com Kajiokê. O SHA-256 protege de arquivo corrompido, não de uma conta invadida. A conta do GitHub deve ter verificação em duas etapas.
- **Versão ruim publicada**: chega a todos na próxima abertura. A volta automática cobre a que não abre, mas não a que abre com defeito.
- **Separação de voz**: a [spec 023](../023-banda-com-coro/spec.md) fixa a versão do `audio-separator`, que fica fora desta atualização. O app deve avisar no admin quando for preciso rodar "Instalar separação de voz" de novo.
- **Antivírus**: o instalador silencioso sem assinatura pode ser bloqueado no Windows. Nesse caso, abre a versão atual e avisa.
