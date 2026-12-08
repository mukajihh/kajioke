#!/bin/bash
# Iniciador do Karaokê Central no macOS (spec 008).
cd "$(dirname "$0")/app" || exit 1
export KARAOKE_PACKAGED=1
printf '\033]0;Karaokê Central\007'
exec ../node/bin/node scripts/iniciar.js
