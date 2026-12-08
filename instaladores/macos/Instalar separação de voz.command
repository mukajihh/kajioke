#!/bin/bash
# Opcional (spec 007/008): prepara a separação de voz e banda do Karaokê Central.
APP="/Applications/Karaoke Central.app"
[ -d "$APP" ] || APP="$(cd "$(dirname "$0")" && pwd)/Karaoke Central.app"
RES="$APP/Contents/Resources"
if [ ! -x "$RES/node/bin/node" ]; then
  echo "Arraste o Karaoke Central para Aplicativos primeiro."; read -r; exit 1
fi
cd "$RES/app" || exit 1
export KARAOKE_PACKAGED=1
exec ../node/bin/node scripts/separacao-app.js
