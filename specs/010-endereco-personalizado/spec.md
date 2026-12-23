# Especificação: Endereço personalizado para os celulares

**Branch**: `claude/project-thread-n0uckp` · **Status**: Implementada · **Criada em**: 2026-12-22
**Depende de**: [001-karaoke-mvp](../001-karaoke-mvp/spec.md), [003-acesso-rede](../003-acesso-rede/spec.md)
**Origem**: issue #21 (endereço `karaoke.local` via mDNS)

## Contexto

Hoje quem não lê o QR code precisa digitar algo como `192.168.15.6:3000`, que é difícil de ditar e
muda quando o roteador troca o IP. Com mDNS, o próprio computador responde por um nome terminado em
`.local` na rede Wi-Fi, sem mexer no roteador e sem servidor na nuvem.

## Cenários de uso e testes

### História 1: Entrar digitando um nome (Prioridade: P1)

A TV e o terminal mostram `karaoke.local`, e esse endereço abre a página nos celulares do mesmo Wi-Fi.

**Critérios de aceite**:
1. **Dado** o karaokê aberto, **quando** um aparelho da rede pergunta por `karaoke.local`, **então** o computador responde com o IP dele nessa rede.
2. **Dado** um celular que não entende `.local`, **então** o QR code continua abrindo (ele usa o IP) e o IP aparece escrito logo abaixo do nome.
3. **Dado** que o mDNS não pode ser usado, **então** a TV mostra o IP, como antes, e o karaokê funciona normalmente.

### História 2: Escolher o nome (Prioridade: P1)

No computador da TV, na tela de espera, a pessoa clica em ✎ ao lado do endereço, digita um nome e salva.

**Critérios de aceite**:
1. **Dado** o nome "Festa do João", **quando** salva, **então** o endereço vira `festa-do-joao.local` na hora, sem reiniciar, em todas as TVs.
2. **Dado** que o karaokê foi reiniciado, **então** o nome escolhido continua valendo.
3. **Dado** um nome já usado por outro aparelho da rede, **então** aparece um aviso e o nome anterior é mantido.
4. **Dado** alguém no celular, **então** não há opção de trocar o nome, e o servidor recusa o pedido.

### Casos de borda
- Mais de uma rede (Wi-Fi, cabo, VPN): cada rede recebe só o IP do computador naquela rede.
- O IP muda durante a festa: o nome passa a apontar para o IP novo.
- Nome só com símbolos ou vazio: recusado com explicação.
- Ao iniciar, o nome já está em uso por outro aparelho: mostra o IP com um aviso e tenta de novo sozinho.

## Requisitos
- **RF-001**: O sistema DEVE responder por mDNS (UDP 5353) ao nome `<nome>.local`; o nome padrão é `kajioke` (era `karaoke` até a [spec 017](../017-nome-kajioke/spec.md)).
- **RF-002**: O nome DEVE ser normalizado: minúsculas, sem acentos, só letras, números e hífen, até 24 caracteres.
- **RF-003**: O nome DEVE ser persistido na pasta de dados.
- **RF-004**: Só o próprio computador do karaokê PODE trocar o nome.
- **RF-005**: O QR code DEVE continuar usando o IP, porque nem todo celular (ex.: Android antigo) resolve `.local`.
- **RF-006**: O sistema DEVE verificar se outro aparelho já usa o nome antes de adotá-lo.
- **RF-007**: `npm run liberar-rede` DEVE liberar também a porta UDP 5353, só para a sub-rede local, e `--remover` DEVE desfazer. Amplia o RF-004 da spec 003.
- **RF-008**: Falhas de mDNS NÃO DEVEM impedir o karaokê de funcionar.
- **RF-009**: O sistema DEVE usar a porta 80, que não aparece no endereço, e a 3000 se a 80 não estiver disponível. `PORT` fixa outra porta.
- **RF-010**: Se o karaokê já estiver aberto em uma dessas portas, um segundo NÃO DEVE subir (os dois usariam os mesmos dados).

## Critérios de sucesso
- **CS-001**: Dá para ditar o endereço em voz alta e a pessoa entrar sem ler o QR code.

## Fora de escopo
- Nomes sem `.local` (ex.: `kara.oke`): os celulares perguntariam ao DNS do roteador, que precisaria ser configurado à mão.
- Domínios próprios na internet e HTTPS.
