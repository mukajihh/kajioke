# Tarefas: Endereço personalizado para os celulares

Formato: `- [x] T001 (#N) [H1] Descrição (arquivos)`. `(#N)` = issue no GitHub (rótulo `spec:010`).

## Fase 1: Nome na rede (P1)
- [x] T001 (#66) [H1] Lógica pura do nome e das respostas mDNS (`src/address-name.js`, `test/address-name.test.js`)
- [x] T002 (#67) [H1] `AddressService`: responder, checar conflito, trocar e guardar o nome (`src/address.js`, `src/network.js`, `test/address.test.js`)

## Fase 2: Escolher o nome (P1)
- [x] T003 (#68) [H2] `/api/info`, evento `address:rename` só para o próprio computador e terminal (`src/server.js`)
- [x] T004 (#69) [H2] TV: nome, IP de reserva e edição na tela de espera (`public/tv.*`)

## Fase 3: Acabamento
- [x] T005 (#70) [H1] `liberar-rede` libera também o nome na rede, UDP 5353 (`scripts/liberar-rede.js`)
- [x] T006 (#71) [H1] README e contratos: endereço personalizado (`README.md`, `specs/001-karaoke-mvp/contracts/*`)
- [x] T007 (#74) [H1] Porta 80 por padrão, com volta para a 3000 (`src/port.js`, `src/server.js`, `scripts/*`, testes)
