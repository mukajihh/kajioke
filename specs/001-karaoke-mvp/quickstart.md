# Guia rápido: validar o MVP

1. Instale Node.js 20+ e rode `npm install` e `npm start` na pasta do projeto.
2. O terminal mostra algo como `Celulares: http://192.168.0.10:3000` e um QR code.
3. No computador ligado à TV, abra `http://localhost:3000/tv`, coloque em tela cheia (F11) e clique em **Começar**.
4. No celular (mesmo Wi-Fi), leia o QR code da TV.
5. Busque "Evidências", toque em **Adicionar**, informe seu nome.
   - ✅ O item aparece na fila do celular e começa a tocar na TV.
   - ✅ A letra aparece na parte de baixo da TV, linha atual em destaque.
6. No celular, use **−0,5 s / +0,5 s** e confirme que a letra se ajusta.
7. Adicione mais duas músicas, reordene, remova uma e toque em **Pular**.
8. Pare o servidor (Ctrl+C) e inicie de novo: a fila continua lá.
9. `npm test` passa.
