# Especificação: Garantir acesso dos celulares na rede local

**Branch**: `003-acesso-rede` · **Status**: Implementada · **Criada em**: 2026-12-07
**Depende de**: [001-karaoke-mvp](../001-karaoke-mvp/spec.md)

## Contexto

No primeiro teste real, o celular não abriu a página. A causa: o Wi-Fi do PC estava como
rede **Pública** no Windows, e o Firewall do Windows tinha criado, na primeira execução do
Node, uma regra que permite o Node só em redes **Particulares** e o bloqueia nas Públicas.

Não é preciso abrir portas no roteador: celulares e PC estão na mesma rede local, e esse
tráfego não passa pelo NAT do roteador. A barreira é o firewall do próprio computador.

## Cenários de uso e testes

### História 1: Saber por que o celular não conecta (Prioridade: P1)

Ao iniciar, o sistema verifica se a rede usada pelos celulares está como Pública (Windows)
e avisa no terminal e na TV, explicando a correção em uma frase.

**Critérios de aceite**:
1. **Dado** Windows com o Wi-Fi como Pública, **quando** `npm start` roda, **então** o terminal mostra um aviso com o caminho exato para mudar para Particular e a alternativa `npm run liberar-rede`.
2. **Dado** o mesmo caso, **quando** a TV está na tela de espera, **então** mostra uma faixa de aviso curta.
3. **Dado** rede Particular, macOS ou Linux, **então** nenhum aviso falso aparece.
4. **Dado** que a verificação falha (PowerShell indisponível), **então** o servidor sobe normalmente, sem aviso.

### História 2: Liberar o acesso com um comando (Prioridade: P2)

`npm run liberar-rede` cria uma regra de entrada no Firewall do Windows só para a porta do
karaokê e só para a sub-rede local, pedindo permissão de administrador (UAC).
`npm run liberar-rede -- --remover` desfaz.

**Critérios de aceite**:
1. **Dado** Windows, **quando** o comando roda, **então** o Windows pede confirmação de administrador e a regra "Karaokê Central (TCP 3000)" é criada com `RemoteAddress LocalSubnet`.
2. **Dado** que a regra já existe, **então** ela é substituída, sem duplicar.
3. **Dado** `--remover`, **então** a regra é apagada.
4. **Dado** macOS ou Linux, **então** o comando só explica o que fazer, sem alterar nada.

### Casos de borda
- Várias interfaces (VPN como Radmin/Hamachi): avaliar só a interface do endereço mostrado aos celulares.
- Porta personalizada (`PORT`): a regra usa a porta configurada.

## Requisitos
- **RF-001**: O sistema DEVE detectar, no Windows, se a interface do endereço principal está num perfil de rede Público.
- **RF-002**: O aviso DEVE aparecer no terminal e em `/api/info` (exibido na TV).
- **RF-003**: O sistema NÃO DEVE alterar configurações do sistema sem uma ação explícita do usuário (`npm run liberar-rede`) e a confirmação de administrador.
- **RF-004**: A regra de firewall DEVE ser limitada à porta TCP do karaokê e à sub-rede local.

## Critérios de sucesso
- **CS-001**: Quem cair no problema descobre a correção só lendo o terminal ou a TV, sem pesquisar.

## Fora de escopo
- Configurar roteador (UPnP, port forwarding) — desnecessário na rede local.
- Detectar isolamento de clientes do Wi-Fi (AP isolation); fica documentado no README.
