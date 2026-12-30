#!/bin/bash
# Opcional (spec 020): copia a extensão que esconde os cards do fim do vídeo e mostra como ativá-la.
APP="/Applications/Kajioke.app"
[ -d "$APP" ] || APP="$(cd "$(dirname "$0")" && pwd)/Kajioke.app"
RES="$APP/Contents/Resources"
if [ ! -x "$RES/node/bin/node" ]; then
  echo "Arraste o Kajioke para Aplicativos primeiro."; read -r; exit 1
fi
cd "$RES/app" || exit 1
exec ../node/bin/node scripts/instalar-extensao.js --app
