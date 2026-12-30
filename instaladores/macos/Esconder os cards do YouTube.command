#!/bin/bash
# Opcional (spec 020): abre o Kajiokê no passo a passo da extensão que esconde os cards do fim do vídeo.
APP="/Applications/Kajioke.app"
[ -d "$APP" ] || APP="$(cd "$(dirname "$0")" && pwd)/Kajioke.app"
RES="$APP/Contents/Resources"
if [ ! -x "$RES/node/bin/node" ]; then
  echo "Arraste o Kajioke para Aplicativos primeiro."; read -r; exit 1
fi
cd "$RES/app" || exit 1
exec ../node/bin/node scripts/iniciar.js --extensao
