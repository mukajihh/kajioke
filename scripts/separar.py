"""Separa voz e banda de um arquivo de áudio (specs 007 e 023).

Uso: python separar.py <entrada> <pasta_saida> <pasta_modelos> <modelo> [emenda]
     python separar.py --baixar <pasta_modelos> <modelo>
     python separar.py --dispositivo

Gera <pasta_saida>/vocals.ogg e <pasta_saida>/instrumental.ogg.
[emenda] é quantos segundos um bloco do modelo passa por cima do outro, com troca suave (só modelos Roformer).
Imprime linhas "PROGRESSO <0-100>" e, no fim, "OK <dispositivo> <segundos>", sem contar o download do modelo.
Com --dispositivo, imprime "DISPOSITIVO <cuda|mps|cpu>" e " coro" se a biblioteca instalada aceita a emenda.
Chamado pelo servidor Node (src/stems.js); não faz parte do núcleo do app.
"""
import os
import sys
import time

BLOCO = 65536  # quadros por vez: gravar a música inteira de uma vez derruba a libsndfile
TAXA = 44100


def gravar_ogg(origem: str, destino: str) -> None:
    """WAV para Ogg Vorbis sem usar o ffmpeg: o do Homebrew não tem o codificador Vorbis."""
    import soundfile as sf

    parcial = destino + ".parcial"
    with sf.SoundFile(origem) as ent, sf.SoundFile(
        parcial, "w", ent.samplerate, ent.channels, format="OGG", subtype="VORBIS"
    ) as sai:
        for bloco in ent.blocks(BLOCO, dtype="float32", always_2d=True):
            sai.write(bloco)
    os.replace(parcial, destino)
    os.remove(origem)


def qual_dispositivo() -> str:
    import torch

    # mps é a GPU dos Macs com Apple Silicon (M1 em diante)
    return "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"


def aceita_emenda() -> bool:
    try:
        from audio_separator.separator.architectures import mdxc_separator as mdxc

        return hasattr(mdxc.MDXCSeparator, "_roformer_chunk_starts") and (
            hasattr(mdxc, "_roformer_chunk_window") or hasattr(mdxc, "signal")
        )
    except ImportError:
        return False


def pesos(tamanho: int, emenda: int):
    """1 no meio do bloco, subindo e descendo em linha reta nas pontas. O audio-separator divide pela soma dos pesos."""
    import numpy as np

    rampa = (np.arange(emenda) + 0.5) / emenda
    janela = np.ones(tamanho)
    janela[:emenda] = rampa
    janela[-emenda:] = rampa[::-1]
    return janela


def usar_emenda(segundos: float) -> None:
    """Blocos quase sem repetição: metade do tempo do overlap 2, sem os saltos do overlap 1 (medido na spec 023).

    O audio-separator só aceita overlap inteiro, então trocamos duas partes internas dele. Por isso a versão é fixa em
    scripts/instalar-separacao.js.
    """
    if not aceita_emenda():
        raise RuntimeError("esta versão do audio-separator não serve para a banda com coro; instale a separação de novo")
    from audio_separator.separator.architectures import mdxc_separator as mdxc

    emenda = int(segundos * TAXA)
    inicios = mdxc.MDXCSeparator._roformer_chunk_starts
    mdxc.MDXCSeparator._roformer_chunk_starts = staticmethod(
        lambda total, bloco, passo: inicios(total, bloco, max(1, bloco - min(emenda, bloco // 2)))
    )

    def janela(tamanho):
        return pesos(tamanho, min(emenda, tamanho // 2))

    if hasattr(mdxc, "_roformer_chunk_window"):  # audio-separator 0.49.2 em diante
        import torch

        mdxc._roformer_chunk_window = lambda tamanho, device=None: torch.tensor(janela(tamanho), dtype=torch.float32, device=device)
    else:
        from types import SimpleNamespace

        mdxc.signal = SimpleNamespace(windows=SimpleNamespace(hamming=janela))


def main() -> int:
    comeco = time.monotonic()
    if sys.argv[1:] == ["--dispositivo"]:
        print(f"DISPOSITIVO {qual_dispositivo()}{' coro' if aceita_emenda() else ''}", flush=True)
        return 0

    import logging

    if len(sys.argv) == 4 and sys.argv[1] == "--baixar":
        from audio_separator.separator import Separator

        os.makedirs(sys.argv[2], exist_ok=True)
        Separator(log_level=logging.WARNING, model_file_dir=sys.argv[2]).download_model_files(sys.argv[3])
        return 0
    if len(sys.argv) not in (5, 6):
        print(__doc__, file=sys.stderr)
        return 2
    entrada, saida, modelos, modelo = sys.argv[1:5]
    emenda = float(sys.argv[5]) if len(sys.argv) == 6 else 0
    os.makedirs(saida, exist_ok=True)

    from audio_separator.separator import Separator

    dispositivo = qual_dispositivo()
    if emenda:
        usar_emenda(emenda)
    print("PROGRESSO 5", flush=True)
    sep = Separator(
        log_level=logging.WARNING,
        model_file_dir=modelos,
        output_dir=saida,
        output_format="WAV",
        use_autocast=dispositivo == "cuda",
        **({"use_native_fp16": True} if dispositivo == "mps" else {}),  # meia precisão: mais rápido, sem diferença audível
        # overlap 2 em vez do padrão do modelo: ~4x mais rápido, diferença inaudível em karaokê
        mdxc_params={"segment_size": 256, "override_model_segment_size": False,
                     "batch_size": 4 if dispositivo == "cuda" else 1, "overlap": 1 if emenda else 2, "pitch_shift": 0},
    )
    antes = time.monotonic()
    sep.download_model_files(modelo)
    comeco += time.monotonic() - antes  # baixar o modelo não conta como preparo
    sep.load_model(model_filename=modelo)
    print("PROGRESSO 20", flush=True)
    arquivos = sep.separate(entrada, {"Vocals": "vocals", "Instrumental": "instrumental", "Other": "instrumental"})
    faltando = [n for n in ("vocals.wav", "instrumental.wav") if not os.path.exists(os.path.join(saida, n))]
    if faltando:
        print(f"ERRO faltam {faltando}; gerados: {arquivos}", file=sys.stderr)
        return 1
    for nome in ("vocals", "instrumental"):
        gravar_ogg(os.path.join(saida, f"{nome}.wav"), os.path.join(saida, f"{nome}.ogg"))
    print("PROGRESSO 100", flush=True)
    print(f"OK {dispositivo} {time.monotonic() - comeco:.1f}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
