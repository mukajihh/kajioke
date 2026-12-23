"""Identifica o tom original de uma música já separada (spec 013).

Uso: python tom.py <pasta com vocals.ogg e instrumental.ogg> <modelo.onnx>

Imprime uma linha JSON: {"tonic": 0 a 11 (0 = Dó), "mode": "major" | "minor", "confidence": 0 a 1}.
Chamado pelo servidor Node (src/stems.js). Usa só o que a separação já instala.
"""
import json
import os
import sys

TAXA = 22050


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    pasta, modelo = sys.argv[1:]

    import numpy as np
    import onnxruntime as ort
    import soundfile as sf
    from math import gcd
    from scipy.signal import resample_poly

    faixas = []
    for nome in ("vocals.ogg", "instrumental.ogg"):
        som, taxa = sf.read(os.path.join(pasta, nome), dtype="float32", always_2d=True)
        som = som.mean(axis=1)
        d = gcd(taxa, TAXA)
        faixas.append(resample_poly(som, TAXA // d, taxa // d))
    n = min(map(len, faixas))
    musica = (faixas[0][:n] + faixas[1][:n]).astype("float32")
    pico = float(np.abs(musica).max()) if n else 0.0
    if n < TAXA * 20 or pico == 0:
        print("ERRO áudio curto ou mudo", file=sys.stderr)
        return 1

    # CPU de propósito: leva menos de 1 s e deixa a placa de vídeo livre
    rede = ort.InferenceSession(modelo, providers=["CPUExecutionProvider"])
    p = rede.run(None, {"audio": (musica / pico)[None, None]})[0][0]
    i = int(p.argmax())
    # Ordem da rede: 0 a 11 = maiores a partir de Lá; 12 a 23 = menores a partir de Si
    maior = i < 12
    print(json.dumps({"tonic": (i + 9) % 12 if maior else (i - 1) % 12,
                      "mode": "major" if maior else "minor",
                      "confidence": round(float(p[i]), 3)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
