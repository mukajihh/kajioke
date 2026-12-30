# Refaz o fundo.tiff da janela do .dmg. Só é preciso ao mudar o desenho. Num Mac:
#   pip install pillow && python3 instaladores/macos/dmg/fundo.py
import os
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
FONTES = "/System/Library/Fonts/Supplemental/"


def desenha(k, destino):
    im = Image.new("RGB", (640 * k, 480 * k), "#F4EFFD")
    d = ImageDraw.Draw(im)

    def texto(y, frase, cor, tamanho, fonte):
        d.text((320 * k, y * k), frase, fill=cor, font=ImageFont.truetype(FONTES + fonte, tamanho * k), anchor="mm")

    texto(44, "Arraste o Kajioke para Aplicativos", "#4413A6", 24, "Arial Bold.ttf")
    y = 185 * k
    d.line((268 * k, y, 356 * k, y), fill="#5B1FD1", width=8 * k)
    d.polygon([(350 * k, y - 18 * k), (382 * k, y), (350 * k, y + 18 * k)], fill="#5B1FD1")
    d.line((60 * k, 296 * k, 580 * k, 296 * k), fill="#CDBDF0", width=k)
    texto(318, "Opcionais, depois de arrastar", "#5A4A80", 14, "Arial.ttf")
    im.save(destino, dpi=(72 * k, 72 * k))


with tempfile.TemporaryDirectory() as tmp:
    um, dois = os.path.join(tmp, "fundo.png"), os.path.join(tmp, "fundo@2x.png")
    desenha(1, um)
    desenha(2, dois)
    subprocess.run(["tiffutil", "-cathidpicheck", um, dois, "-out", os.path.join(AQUI, "fundo.tiff")], check=True)
