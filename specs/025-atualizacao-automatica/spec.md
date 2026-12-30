# Especificação: Atualização automática

**Branch**: `claude/project-thread-ywtqvz` · **Status**: Rascunho · **Criada em**: 2026-12-30
**Depende de**: [008](../008-instaladores/spec.md) · **Constituição**: 2.0.0, com emenda proposta (T001)
**Desenho**: [Rede e acesso](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=25-2927), [celular](https://www.figma.com/design/nll0dyTdtNJenptsi6Zlvq/?node-id=44-1057)

## Cenários de uso e testes

### História 1: Abrir e já estar na última versão (Prioridade: P1)
Toda vez que o Kajiokê abre, ele procura a última versão publicada no repositório. Se houver uma mais nova, baixa, instala e abre já atualizado.

**Por que essa prioridade**: hoje cada correção exige baixar e instalar à mão, e muita gente fica numa versão antiga sem saber.
**Teste independente**: instalar uma versão antiga, abrir com internet e conferir a versão que aparece na TV.
**Critérios de aceite**:
1. **Dado** uma versão mais nova publicada, **quando** abro o Kajiokê, **então** ele se atualiza antes de abrir a TV e mostra o andamento no terminal.
2. **Dado** que já estou na última versão, **então** o Kajiokê abre normalmente, com no máximo 3 segundos a mais.
3. **Dado** que ele se atualizou, **então** a fila, o histórico, as configurações, as músicas preparadas e a separação de voz continuam como estavam.
4. **Dado** que ele se atualizou, **então** o terminal diz a versão nova e onde ler o que mudou.

### História 2: Nunca ficar sem karaokê por causa disso (Prioridade: P1)
**Teste independente**: abrir sem internet, cortar a internet no meio do download e usar um pacote com defeito.
**Critérios de aceite**:
1. **Dado** que não há internet ou o GitHub não responde, **então** abre a versão que já está instalada, sem erro.
2. **Dado** um download lento, **quando** passam 2 minutos, **então** abre a versão atual e a nova fica para a próxima abertura.
3. **Dado** um arquivo corrompido ou incompleto, **então** ele é descartado e nada é instalado.
4. **Dado** que a versão nova não abre, **então** a anterior volta sozinha, e aquela versão não é tentada de novo.

### História 3: Ver a versão e atualizar pelo admin (Prioridade: P2)
1. **Dado** Rede e acesso, no computador ou no celular, **então** vejo a versão instalada.
2. **Dado** que estou na última versão, **então** a tela diz isso, e no computador o botão "Procurar" confere de novo.
3. **Dado** uma versão nova, **então** aparece o botão "Atualizar".
4. **Quando** toco em "Atualizar" e confirmo, **então** o Kajiokê fecha, se atualiza e abre de novo. A música atual volta para o começo da fila.
5. **Dado** o computador, **então** posso desligar "Atualizar sozinho ao abrir", que começa ligado.

### Casos de borda
- O Kajiokê já está aberto: abrir de novo só mostra a TV, como hoje. Nada é atualizado no meio da festa sem alguém confirmar no admin.
- Publicação ainda sem o arquivo deste sistema: conta como se não houvesse versão nova.
- Versões de teste (pré-lançamento) são ignoradas, e nunca se volta para uma versão menor.
- Rodando pelo código (`npm start`): só avisa que há versão nova. Os arquivos do projeto não são tocados.
- Mac com o app aberto direto da pasta de downloads ou sem permissão de escrita: avisa para arrastar para Aplicativos e abre a versão atual.
- Atualização pedida pelo admin: o PIN sorteado continua o mesmo ao reabrir, para o celular não perder o acesso.
- A TV e os celulares abertos se reconectam sozinhos quando o Kajiokê volta.
- Sem espaço em disco: avisa e abre a versão atual.

## Requisitos

### Funcionais
- **RF-001**: Ao abrir, o app instalado DEVE consultar a última versão publicada em `mukajihh/kajioke`, sem conta nem senha.
- **RF-002**: A atualização DEVE usar só os arquivos dessa publicação, por HTTPS, e conferir o SHA-256 informado pelo GitHub antes de instalar.
- **RF-003**: A troca de versão DEVE ser completa ou não acontecer. A anterior fica guardada até a nova responder.
- **RF-004**: A consulta NÃO DEVE enviar dados da festa nem identificar a pessoa.
- **RF-005**: A atualização NÃO DEVE mexer na pasta de dados do usuário.
- **RF-006**: O sistema DEVE funcionar no Windows, no Mac (Apple Silicon e Intel) e no Linux (x64 e arm64).
- **RF-007**: DEVE existir uma forma de desligar no admin e por variável de ambiente.

### Entidades-chave
- **Versão publicada**: número, arquivo de cada sistema, SHA-256 e texto do que mudou.
- **Versão recusada**: a que falhou ao abrir neste computador.

## Critérios de sucesso
- **CS-001**: Nos três sistemas, uma instalação antiga chega à última versão só abrindo o app, sem nenhum clique.
- **CS-002**: Em todas as falhas da História 2, a TV abre.

## Fora de escopo
- Trocar a versão sem fechar o Kajiokê.
- Atualizar as ferramentas da separação de voz (Python e modelos).
- Assinatura paga dos aplicativos na Apple e na Microsoft.
- Atualizar sozinho quem está na 1.3.0 ou anterior: essas versões ainda não têm o atualizador e precisam de uma última instalação à mão.
