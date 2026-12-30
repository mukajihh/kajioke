# Plano: Separar voz e banda

**Spec**: [spec.md](./spec.md)

## Pipeline

```
fila muda → StemsService.sync(videoIds) → próxima tarefa (1 por vez)
  yt-dlp --js-runtimes node:<node> -x --audio-format wav  → data/stems/<id>/source.wav
  python scripts/separar.py source.wav <dir> data/models  → vocals.ogg + instrumental.ogg
  apaga source.wav, grava meta.json, difunde status
TV: vídeo mudo + 2 <audio> (/stems/<id>/*.ogg) presos a player.getCurrentTime()
```

| Arquivo | Mudança |
|---|---|
| `src/stems-plan.js` | Lógica pura: ordem das tarefas, poda do cache, leitura de `PROGRESSO n`, limites do mix |
| `src/stems.js` | `StemsService`: detecção das ferramentas, fila de tarefas, `spawn` de yt-dlp e Python, cache |
| `src/state.js` | `player.mix { vocals, band }`, `setMix(change)`, persistido |
| `src/server.js` | rota `/stems`, evento `mix:set`, `stems.sync()` quando a fila muda, `stems` no estado difundido |
| `scripts/separar.py` | Chama `audio-separator` (BS-Roformer, autocast na GPU, overlap 2) |
| `scripts/instalar-separacao.js` | `npm run instalar-separacao`: confere yt-dlp/ffmpeg/uv, cria `.separador/venv`, instala `audio-separator` e PyTorch (CUDA se houver `nvidia-smi`), grava `.separador/config.json` |
| `public/tv.*` | `<audio>` de voz e banda, laço de sincronia (250 ms), `player.mute()` quando há faixas, controle Som na barra do mouse, ícone de status no painel |
| `public/index.html`, `phone.*` | linha Som (Voz, Banda, Voz guia) e ícone de status na fila |
| `README.md` | Seção "Separar voz e banda (opcional)" |

## Decisões
- **audio-separator + BS-Roformer** em vez de Demucs: o repositório oficial do Demucs foi arquivado em 2025, e os modelos Roformer têm SDR de voz maior (~12,9).
- **MelBand Roformer (Kim) no Apple Silicon**: em um M4, uma música de 3:30 separa em 1 min 48 s, contra cerca de 5 min do BS-Roformer. O overlap 1 cortaria pela metade, mas dá estalos.
- **overlap 2 + autocast**: 4 min de música em ~45 s na RTX 4080 (o padrão levava ~2 min). `use_native_fp16` foi mais lento nos testes.
- **WAV antes de separar**: o `soundfile` não lê WebM/Opus.
- **Ferramentas e Python dentro de `.separador/`** (ignorado pelo git): nada é instalado no Python do sistema. No Windows, rodar `uv` fora do `AppData` evita a virtualização de pastas de apps empacotados.
- **`<audio>.volume`** em vez de Web Audio: suficiente para dois volumes, sem gesto extra (o clique em "Começar" já libera o som).
- **Sincronia**: a cada 250 ms, se o player está tocando e o vídeo é o esperado, corrige o `currentTime` das faixas quando o desvio passa de 150 ms (detalhes da correção no plano da spec 009); pausado, anúncio ou carregando, as faixas pausam.

## Verificação da Constituição
- **II**: recurso opcional, detectado em tempo de execução, fora do `npm install`. Sem ele, nada muda. ✔ (2.0.0)
- **V**: baixa só músicas da fila, processa e guarda localmente, serve apenas para as telas da festa; o vídeo continua no player oficial, com anúncios. ✔ (2.0.0)
- **III**: ajustar voz e banda cabe em 1 toque. **IV**: nada obrigatório na TV. **VII**: lógica pura em `stems-plan.js` com testes.
