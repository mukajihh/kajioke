# Janela do .dmg (spec 008): app, seta e pasta Aplicativos. Lida pelo dmgbuild em scripts/empacotar.js.
# As posições acompanham o desenho de fundo.tiff (640x480 pontos, com versão 2x), feito por fundo.py.
import os

stage = defines["stage"]  # noqa: F821 (o dmgbuild injeta "defines")
aqui = defines["recursos"]  # noqa: F821

APP = "Kajioke.app"
VOZ = "Instalar separação de voz.command"
CARDS = "Esconder os cards do YouTube.command"

format = "UDZO"
files = [os.path.join(stage, nome) for nome in (APP, VOZ, CARDS)]
symlinks = {"Applications": "/Applications"}
hide_extensions = [VOZ, CARDS]
icon = os.path.join(stage, APP, "Contents", "Resources", "AppIcon.icns")

background = os.path.join(aqui, "fundo.tiff")
window_rect = ((200, 200), (640, 508))  # 480 do fundo + 28 da barra de título
default_view = "icon-view"
show_toolbar = show_sidebar = show_status_bar = show_pathbar = show_tab_view = False
icon_size = 96
text_size = 12
icon_locations = {APP: (180, 185), "Applications": (460, 185), VOZ: (200, 390), CARDS: (440, 390)}
