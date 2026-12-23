"""Acha o tempo de cada palavra da letra na faixa de voz separada (spec 015).

Uso: python palavras.py <pasta com vocals.ogg e letra.json> <pasta_modelos>
     python palavras.py --baixar <pasta_modelos>

letra.json: {"lyricsId", "lines": [{"t": segundos, "words": ["so", "a-z", "e apóstrofo"]}]}
Grava palavras.json: {"lyricsId", "shift", "agree", "lines": [[[início, fim], ...] | null]}
  shift = atraso da letra em relação ao vídeo; agree = parte das linhas que concorda com ele.
Chamado pelo servidor Node (src/stems.js). Usa só o que a separação já instala, mais o modelo
MMS_FA (1,2 GB, CC-BY-NC 4.0), baixado uma vez com --baixar.
"""
import json
import os
import statistics
import sys

TAXA, PASSO = 16000, 320  # o modelo dá uma resposta a cada 20 ms
FOLGA = 0.6               # s: margem em volta da linha
FAIXA = 0.6               # s: diferença aceita entre linhas que concordam


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2

    import torch
    import torchaudio.functional as F
    from torchaudio.pipelines import MMS_FA

    baixar = sys.argv[1] == "--baixar"
    onde = {"model_dir": os.path.join(sys.argv[2], "mms_fa"), "map_location": "cpu"}
    rede = MMS_FA.get_model(with_star=False, dl_kwargs=onde)
    if baixar:
        print("OK")
        return 0

    import soundfile as sf

    pasta = sys.argv[1]
    with open(os.path.join(pasta, "letra.json"), encoding="utf-8") as f:
        letra = json.load(f)
    linhas = letra["lines"]
    som, taxa = sf.read(os.path.join(pasta, "vocals.ogg"), dtype="float32", always_2d=True)
    som = F.resample(torch.from_numpy(som.mean(axis=1).copy()), taxa, TAXA)

    letras = MMS_FA.get_dict(star=None)
    QUALQUER = len(letras)  # símbolo que aceita qualquer som entre as linhas

    def ouvir(aparelho):
        """Probabilidade de cada letra a cada 20 ms, em pedaços de 20 s com 2 s de contexto."""
        rede.to(aparelho).eval()
        nucleo, contexto, partes = 1000, 100, []
        total = len(som) // PASSO
        with torch.inference_mode():
            for a in range(0, total, nucleo):
                ini, fim = max(0, a - contexto), min(total, a + nucleo + contexto)
                trecho = som[ini * PASSO:fim * PASSO + 80]
                if len(trecho) < TAXA // 10:
                    break
                saida = rede(trecho[None].to(aparelho))[0][0].float().cpu()
                partes.append(saida[a - ini:a - ini + nucleo])
        p = torch.cat(partes)
        return torch.cat([p, torch.zeros(len(p), 1)], 1)

    if torch.cuda.is_available():
        try:
            prob = ouvir("cuda")
        except torch.cuda.OutOfMemoryError:
            torch.cuda.empty_cache()
            prob = ouvir("cpu")
    else:
        prob = ouvir("cpu")

    def alinhar(p, itens):
        """itens: palavras ou None (qualquer som). Devolve [início, fim] de cada um, ou None se não couber."""
        alvo = [x for w in itens for x in ([QUALQUER] if w is None else [letras[c] for c in w])]
        if len(alvo) + sum(a == b for a, b in zip(alvo, alvo[1:])) >= len(p):
            return None
        caminho, nota = F.forced_align(p[None], torch.tensor([alvo], dtype=torch.int32), blank=0)
        trechos = F.merge_tokens(caminho[0], nota[0].exp())
        fora, i = [], 0
        for w in itens:
            n = 1 if w is None else len(w)
            fora.append((trechos[i].start * PASSO / TAXA, trechos[i + n - 1].end * PASSO / TAXA))
            i += n
        return fora

    def gravar(atraso, acordo, tempos):
        destino = os.path.join(pasta, "palavras.json")
        with open(destino + ".tmp", "w", encoding="utf-8") as f:
            json.dump({"lyricsId": letra["lyricsId"], "shift": round(atraso, 3), "agree": round(acordo, 3), "lines": tempos}, f)
        os.replace(destino + ".tmp", destino)
        print("OK")
        return 0

    nada = [None] * len(linhas)
    com_texto = [i for i, l in enumerate(linhas) if l["words"]]
    if not com_texto:
        return gravar(0, 0, nada)

    # 1. A letra inteira contra a música inteira, sem olhar os tempos: mostra o atraso da letra.
    itens, primeira = [None], {}
    for i in com_texto:
        primeira[i] = len(itens)
        itens += [*linhas[i]["words"], None]
    geral = alinhar(prob, itens)
    if not geral:
        return gravar(0, 0, nada)
    difs = sorted(geral[k][0] - linhas[i]["t"] for i, k in primeira.items())
    grupo = max(([d for d in difs if a <= d <= a + FAIXA] for a in difs), key=len)
    atraso, acordo = statistics.median(grupo), len(grupo) / len(difs)

    # 2. Cada linha dentro do seu trecho: uma linha difícil não atrapalha as outras.
    tempos = list(nada)
    for i in com_texto:
        ini = linhas[i]["t"] + atraso
        fim = linhas[i + 1]["t"] + atraso if i + 1 < len(linhas) else ini + 6
        a = max(0, int((ini - FOLGA) * TAXA / PASSO))
        p = prob[a:max(a, int((fim + FOLGA) * TAXA / PASSO))]
        achado = alinhar(p, [None, *linhas[i]["words"], None]) if len(p) else None
        if achado:
            base = a * PASSO / TAXA
            tempos[i] = [[round(x + base, 3), round(y + base, 3)] for x, y in achado[1:-1]]
    return gravar(atraso, acordo, tempos)


if __name__ == "__main__":
    sys.exit(main())
