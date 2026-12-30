#!/bin/sh
# Instala o Kajiokê para o usuário atual (spec 008). Não precisa de sudo.
#   ./instalar.sh            instala ou atualiza
#   ./instalar.sh --remover  desinstala (os dados em ~/.local/share/karaoke-central ficam)
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/karaoke-central-app"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
BIN="$HOME/.local/bin"

if [ "$1" = "--remover" ]; then
  rm -rf "$DEST" "$APPS/karaoke-central.desktop" "$APPS/karaoke-central-separacao.desktop" "$APPS/karaoke-central-sem-cards.desktop" "$BIN/karaoke-central"
  echo "Kajiokê removido."
  exit 0
fi

echo "Instalando em $DEST…"
rm -rf "$DEST"
mkdir -p "$DEST" "$APPS" "$BIN"
cp -R "$SRC/node" "$SRC/app" "$SRC/karaoke-central" "$SRC/icone.png" "$DEST/"
chmod +x "$DEST/karaoke-central" "$DEST/node/bin/node"
ln -sf "$DEST/karaoke-central" "$BIN/karaoke-central"

cat > "$APPS/karaoke-central.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Kajiokê
Comment=Karaokê com YouTube na TV e fila pelo celular
Exec="$DEST/karaoke-central"
Icon=$DEST/icone.png
Terminal=true
Categories=AudioVideo;Audio;
EOF

cat > "$APPS/karaoke-central-separacao.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Kajiokê: instalar separação de voz
Comment=Opcional: separa voz e banda das músicas
Exec="$DEST/karaoke-central" --separacao
Icon=$DEST/icone.png
Terminal=true
Categories=AudioVideo;Audio;
EOF

cat > "$APPS/karaoke-central-sem-cards.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Kajiokê: esconder os cards do YouTube
Comment=Opcional: extensão do Chrome para a tela da TV
Exec="$DEST/karaoke-central" --sem-cards
Icon=$DEST/icone.png
Terminal=true
Categories=AudioVideo;Audio;
EOF

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" || true
echo "Pronto! Abra \"Kajiokê\" no menu de aplicativos ou rode: karaoke-central"

# Opcional (spec 020): só pergunta quando há alguém no terminal.
if [ -t 0 ]; then
  printf 'Esconder na TV os cards que o YouTube põe no fim dos vídeos? É uma extensão do navegador. [s/N] '
  read -r R || R=""
  case "$R" in [sS]*) exec "$DEST/karaoke-central" --sem-cards ;; esac
fi
