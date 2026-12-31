# Especificação: Banda com coro e modelos de separação

**Branch**: `claude/project-thread-ywtqvz` · **Status**: Em implementação · **Criada em**: 2026-12-30
**Depende de**: [007](../007-separar-voz/spec.md), [013](../013-tom-original/spec.md), [015](../015-letra-pintada/spec.md) · **Constituição**: 2.0.0
**Desenho**: [modelo no admin](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=25-1792)

## Cenários de uso e testes

### História 1: Cantar com os vocais de apoio (Prioridade: P1)
Quem cuida da festa escolhe o modelo com coro. A voz principal sai e os vocais de apoio ficam. Para quem usa o celular, nada muda: continua escolhendo entre só a banda e música original.

**Por que essa prioridade**: foi o que o Murillo mais gostou ao comparar os modelos.
**Teste independente**: escolher o modelo com coro, colocar uma música e ouvir a banda.
**Critérios de aceite**:
1. **Dado** o modelo com coro escolhido, **quando** alguém pede "Só a banda", **então** a música toca com os vocais de apoio.
2. **Dado** qualquer modelo, **então** o celular e a TV mostram as mesmas opções e os mesmos textos, sem falar em coro.
3. **Dado** o modelo com coro, **então** volume da voz, voz guia, tom e letra pintada funcionam como nos outros.
4. **Dado** uma música preparada sem coro, **quando** o modelo passa a ser o com coro, **então** ela é preparada de novo na próxima vez que for pedida, e vice-versa.

### História 2: Banda pronta mais cedo (Prioridade: P1)
Só a banda passa a usar o modelo Rápido, o mais leve de baixar e o que termina antes.

**Teste independente**: num Mac com M4, colocar uma música nova e medir do fim do download até a banda ficar pronta.
**Critérios de aceite**:
1. **Dado** um Mac com Apple Silicon, **então** o Rápido é o padrão.
2. **Dado** outro computador, **então** o padrão atual continua até o teste no Windows (T008).
3. **Dado** o modelo Detalhado escolhido, **então** as próximas músicas usam esse modelo.

### História 3: Saber quanto demora neste computador (Prioridade: P2)
1. **Dado** pelo menos uma música preparada com um modelo, **então** o tempo mostrado é a média das últimas preparadas com ele neste computador.
2. **Dado** um modelo nunca usado, **então** nenhum tempo é inventado.

### Casos de borda
- Músicas já preparadas continuam valendo e só são refeitas ao trocar para o modelo com coro ou sair dele.
- O modelo escolhido falhou ou não baixou: tenta o padrão do computador e, depois, outro que já esteja baixado. Se todos falharem, toca a original, como hoje.
- Computador sem placa de vídeo compatível: o modelo com coro nunca é o padrão, porque pode demorar vários minutos.
- Preparar de novo com outro modelo falhou (sem internet, por exemplo): vale a banda feita antes.
- Vídeo de karaokê: continua entrando com o som original por padrão.

## Requisitos

### Funcionais
- **RF-001**: O modelo DEVE valer para a festa toda. Ninguém escolhe o modelo pelo celular de convidado.
- **RF-002**: O sistema DEVE guardar com qual modelo cada música foi preparada.
- **RF-003**: O sistema DEVE ter estes modelos:

| Modelo | Mac com Apple Silicon | Outros | Download |
|---|---|---|---|
| Rápido | `UVR-MDX-NET-Voc_FT.onnx` | o mesmo | 67 MB |
| Detalhado | `vocals_mel_band_roformer.ckpt` | `model_bs_roformer_ep_317_sdr_12.9755.ckpt` | 913 MB ou 639 MB |
| Com coro | `mel_band_roformer_karaoke_gabox.ckpt` | o mesmo | 913 MB |

- **RF-004**: O modelo com coro DEVE usar blocos com 1 segundo de sobreposição, com transição suave.
- **RF-005**: A troca de modelo DEVE valer para as próximas músicas. A que está sendo preparada termina com o modelo antigo.
- **RF-006**: Enquanto um modelo novo baixa, o anterior DEVE continuar valendo.
- **RF-007**: O sistema DEVE guardar o tempo de preparo por modelo, sem contar o download da música nem o do modelo.
- **RF-008**: A versão do `audio-separator` DEVE ser fixa.

### Entidades-chave
- **Modelo**: nome, arquivo, tamanho e tempo médio neste computador.

## Critérios de sucesso
- **CS-001**: Num M4, uma música de 4 minutos fica pronta em até 45 s com o Rápido e em até 1 min 30 s com coro, sem contar downloads.
- **CS-002**: No teste de emendas em `Choram as Rosas` e `Lose Control`, a faixa da banda com coro não tem salto forte.

## Fora de escopo
- A tela para escolher o modelo: [spec 024](../024-tela-admin/spec.md).
- Aceleração em placas AMD e Intel no Windows.
- Voz de 0,5 a 2,3 dB mais alta que na gravação depois de separada. Foi medido no teste e parece já acontecer hoje.

## Questões em aberto
- [PRECISA ESCLARECER: tempo e memória do Rápido e do coro no Windows com NVIDIA. O teste está marcado para 4 de janeiro.]
- [PRECISA ESCLARECER: o Rápido chegou a 7,5 GB de memória no Mac. Falta saber se funciona em computadores com 8 GB e se dá para reduzir.]
