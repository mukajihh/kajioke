#!/bin/bash
# Opcional (spec 007/008): prepara a separação de voz e banda do Kajiokê.
APP="/Applications/Kajioke.app"
[ -d "$APP" ] || APP="$(cd "$(dirname "$0")" && pwd)/Kajioke.app"
RES="$APP/Contents/Resources"
if [ ! -x "$RES/node/bin/node" ]; then
  echo "Arraste o Kajioke para Aplicativos primeiro."; read -r; exit 1
fi
cd "$RES/app" || exit 1
export KARAOKE_PACKAGED=1
exec ../node/bin/node scripts/separacao-app.js
