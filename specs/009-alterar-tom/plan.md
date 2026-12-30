# Plano de implementação: Alterar o tom da música

**Branch**: `claude/project-thread-xxeiue` · **Spec**: [spec.md](./spec.md)

## Resumo
```
celular/TV → tone:set → item.tone → estado difundido
TV:  <audio> voz  ─┬─ direto (tom 0) ───────────┬→ saída
     <audio> banda ─┴─ AudioWorklet de tom (≠ 0) ─┘
```

## Contexto técnico
- **[signalsmith-stretch](https://www.npmjs.com/package/signalsmith-stretch)** (MIT, sem dependências): AudioWorklet + WASM num único arquivo JS. Muda o tom sem mudar a velocidade, em tempo real, no navegador da TV. Entra no `npm install`, sem binário nativo, e é servido pelo próprio servidor em `/pitch-shift.js` (funciona sem internet).
- **Por que não ffmpeg/Python**: gerar arquivos novos a cada mudança levaria segundos e ocuparia cache; no navegador o ajuste é imediato.
- **Grafo criado só no primeiro uso**: quem não muda o tom continua com os `<audio>` simples da spec 007. Os `<audio>` só são ligados ao Web Audio depois que o processamento carregou e o som está liberado; se algo falhar antes, nada muda.
- **Um nó por faixa**, com o mesmo tom. Na voz, a compensação de formantes evita o efeito "esquilo".
- **Atraso**: o nó informa a própria latência; depois da primeira mudança de tom, as faixas tocam adiantadas nesse valor, mais o atraso do Web Audio até a caixa de som (`outputLatency`). O caminho direto (tom 0) passa por um `DelayNode` com o mesmo atraso do processador, então trocar o tom não mexe no ponto da música.
- **Sincronia sem mudar o andamento** (`src/stems-sync.js`): antes, um desvio acima de 40 ms fazia a faixa tocar 4% mais rápida ou mais lenta, e o tempo informado pelo player oscila, então ela acelerava e freava. Agora a TV segue a mediana das leituras do vídeo, corrige até 150 ms com 1% de velocidade e, acima disso, pula para o ponto certo, já descontando a demora do pulo anterior.
- **AudioWorklet exige contexto seguro**: `http://localhost` atende; TV aberta pelo IP da rede não (RF-006).

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Biblioteca servida localmente |
| II. Multiplataforma | ✔ | JS + WASM, sem binário nativo; o recurso só aparece com a separação opcional |
| III. Zero atrito | ✔ | 1 toque por meio tom |
| IV. TV vista de longe | ✔ | Nada obrigatório na TV |
| V. Plataformas | ✔ | Só mexe nas faixas locais; o player do YouTube não é alterado |
| VII. Testável e simples | ✔ | Regras em `src/tone.js`, com testes; sem build step |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `src/tone.js` | Lógica pura: limites, soma e valor absoluto |
| `src/state.js` | `item.tone`, `setTone`, cópia em `readd` |
| `src/stems-sync.js` | Lógica pura: relógio estável do vídeo e correção de cada faixa |
| `src/server.js` | `/stems-sync.js`, `/pitch-shift.js`, `tone:set`, `tv:tone-error` |
| `public/tv.*` | Processamento do tom, sincronia com atraso, controle Tom na barra |
| `public/index.html`, `phone.*`, `shared.js` | Linha Tom no bloco Som |

## Riscos
- Mudanças grandes (±5, ±6) soam menos naturais, sobretudo na bateria: limite de ±6, que já cobre todos os tons.
- Uso de CPU: dois processadores de tom ao mesmo tempo, só com tom ≠ 0. Não medido em computadores fracos; a biblioteca tem um modo mais leve (`preset: "cheaper"`) se for preciso.
