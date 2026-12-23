"""Separa voz e banda de um arquivo de áudio (spec 007).

Uso: python separar.py <entrada> <pasta_saida> <pasta_modelos> [modelo]

Gera <pasta_saida>/vocals.ogg e <pasta_saida>/instrumental.ogg.
Imprime linhas "PROGRESSO <0-100>" e, no fim, "OK <dispositivo>".
Chamado pelo servidor Node (src/stems.js); não faz parte do núcleo do app.
"""
import os
import sys

BLOCO = 65536  # quadros por vez: gravar a música inteira de uma vez derruba a libsndfile
MODELO_PADRAO = "model_bs_roformer_ep_317_sdr_12.9755.ckpt"


def gravar_ogg(origem: str, destino: str) -> None:
    """WAV para Ogg Vorbis sem usar o ffmpeg: o do Homebrew não tem Vorbis e grava FLAC, que o Safari não toca."""
    import soundfile as sf

    parcial = destino + ".parcial"
    with sf.SoundFile(origem) as ent, sf.SoundFile(
        parcial, "w", ent.samplerate, ent.channels, format="OGG", subtype="VORBIS"
    ) as sai:
        for bloco in ent.blocks(BLOCO, dtype="float32", always_2d=True):
            sai.write(bloco)
    os.replace(parcial, destino)
    os.remove(origem)


def main() -> int:
    if len(sys.argv) < 4:
        print(__doc__, file=sys.stderr)
        return 2
    entrada, saida, modelos = sys.argv[1:4]
    modelo = sys.argv[4] if len(sys.argv) > 4 else MODELO_PADRAO
    os.makedirs(saida, exist_ok=True)

    import logging
    import torch
    from audio_separator.separator import Separator

    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    print("PROGRESSO 5", flush=True)
    sep = Separator(
        log_level=logging.WARNING,
        model_file_dir=modelos,
        output_dir=saida,
        output_format="WAV",
        use_autocast=dispositivo == "cuda",
        # overlap 2 em vez do padrão do modelo: ~4x mais rápido, diferença inaudível em karaokê
        mdxc_params={"segment_size": 256, "override_model_segment_size": False,
                     "batch_size": 4 if dispositivo == "cuda" else 1, "overlap": 2, "pitch_shift": 0},
    )
    sep.load_model(model_filename=modelo)
    print("PROGRESSO 20", flush=True)
    arquivos = sep.separate(entrada, {"Vocals": "vocals", "Instrumental": "instrumental"})
    faltando = [n for n in ("vocals.wav", "instrumental.wav") if not os.path.exists(os.path.join(saida, n))]
    if faltando:
        print(f"ERRO faltam {faltando}; gerados: {arquivos}", file=sys.stderr)
        return 1
    for nome in ("vocals", "instrumental"):
        gravar_ogg(os.path.join(saida, f"{nome}.wav"), os.path.join(saida, f"{nome}.ogg"))
    print("PROGRESSO 100", flush=True)
    print(f"OK {dispositivo}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
