# Especificação: Logo e identidade

**Branch**: `claude/project-thread-r4seur` · **Status**: Implementada · **Criada em**: 2026-12-23
**Depende de**: [012](../012-novo-visual/spec.md) · **Constituição**: 2.0.0

## Cenários de uso e testes

### História 1: Reconhecer o karaokê (Prioridade: P1)
Quem está na festa vê o mesmo personagem na TV, no celular e na aba do navegador.

**Por que essa prioridade**: o app não tinha logo nem favicon; nada ligava a TV ao site aberto no celular.
**Teste independente**: abrir `/tv` e `/` e olhar a aba do navegador e as telas sem música.
**Critérios de aceite**:
1. **Dado** a TV ou o celular aberto, **quando** olho a aba do navegador, **então** vejo o logo, legível a 16 px.
2. **Dado** que ninguém está cantando, **quando** olho a TV ou a aba Cantar, **então** vejo o microfone cantando.
3. **Dado** que uma música está tocando, **quando** olho a TV, **então** o logo não aparece sobre o vídeo nem a letra.

### Casos de borda
- Fila aberta na TV durante a espera: a tela fica estreita e o mascote some.
- Celular com tela baixa (até 620 px): o mascote some e o texto continua visível.
- Navegador do celular com modo escuro forçado (ex.: Samsung Internet): o logo mantém as cores.
- Safari do iPhone, que não desenha os truques contra o modo escuro forçado: ícones e fundos coloridos usam cores simples e continuam visíveis.
- Sistema com redução de movimento: o mascote fica parado.

## Requisitos

### Funcionais
- **RF-001**: O logo DEVE ser um microfone cantando, com as cores da spec 012: cabeça amarela, corpo branco e olhos no formato do acento do "ê". Ele usa uma hachimaki, a faixa dos festivais japoneses, pela origem do sobrenome Kajihara.
- **RF-002**: DEVE existir uma versão simplificada para tamanhos pequenos, usada como favicon e no topo do celular.
- **RF-003**: As duas páginas DEVEM ter favicon em SVG, `.ico` para navegadores antigos e ícone para a tela inicial do iPhone.
- **RF-004**: Na TV, o logo DEVE aparecer na abertura e na espera, sem cobrir o QR code, o endereço ou os avisos.
- **RF-005**: No celular, o logo DEVE aparecer no topo de Cantar e Fila e em "O palco está livre".
- **RF-006**: Os instaladores e atalhos DEVEM usar o mesmo ícone do favicon.
- **RF-007**: No celular, o roxo, o amarelo, o vermelho e o verde, e o texto e os ícones sobre eles, DEVEM manter as cores com o modo escuro forçado do navegador. Os campos de digitar podem ficar escuros.

## Critérios de sucesso
- **CS-001**: Olhos e boca distinguíveis a 16 × 16 px.
- **CS-002**: Nenhum toque a mais e nenhuma dependência nova.

## Fora de escopo
- Logo durante a música ou dentro do QR code.
