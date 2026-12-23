# Plano de implementação: Logo e identidade

**Branch**: `claude/project-thread-r4seur` · **Spec**: [spec.md](./spec.md)

## Resumo
Dois SVGs desenhados à mão, servidos de `public/`, usados com `<img>` e `<link rel="icon">`.

## Contexto técnico
- `logo.svg` tem fundo transparente e funciona sobre o roxo da TV e o fundo escuro do celular.
- `favicon.svg` tem fundo roxo, traço mais grosso e rosto menos inclinado, para os olhos caírem bem nos pixels a 16 px.
- `favicon.ico` (16, 32 e 48 px) e `apple-touch-icon.png` (180 px, sem cantos arredondados: o iOS arredonda) são gerados do `favicon.svg`, assim como `instaladores/icone.*`. Nos `.ico`, o tamanho de 16 px vem do `favicon-16.svg`, desenhado na grade de pixels. Se ele mudar, precisam ser gerados de novo.
- O celular usa `logo-topo.png` (de `favicon.svg`, 152 px) e `logo-celular.png` (de `logo.svg`, 420×504 px), que `phone.js` passa para `canvas`.
- Modo escuro forçado, medido no Samsung Internet com `teste-cores.html` (amarelo `#FFE14D`): cor, gradiente, borda e sombra viram marrom; ladrilho PNG cai para `#7D7234` e SVG para `#CBB442`; `canvas`, `drop-shadow` e texto claro continuam vivos; texto escuro fica claro.
- Por isso os fundos e ícones coloridos do celular são pintados com `filter:drop-shadow`, o logo vai para `canvas` e o texto escuro é um PNG recortado nas letras (`background-clip:text`).
- O modo forçado do Chromium ajuda a testar, mas não escurece imagem: o resultado final só dá para conferir no aparelho.
- Teste local: Chromium com `--blink-settings=forceDarkModeEnabled=true` e a página sem `color-scheme:dark`. O Samsung Internet só dá para conferir no aparelho.

## Verificação da Constituição
| Princípio | Atende? | Observação |
|---|---|---|
| I. Local primeiro | ✔ | Arquivos servidos pelo próprio app |
| II. Multiplataforma | ✔ | Nenhuma dependência |
| III. Zero atrito | ✔ | Nenhum toque a mais |
| IV. TV vista de longe | ✔ | Só na abertura e na espera |
| VII. Testável e simples | ✔ | Sem build; `test/public.test.js` confere os arquivos |

## Estrutura do projeto
| Arquivo | Mudança |
|---|---|
| `public/logo.svg` | Logo completo |
| `public/favicon.svg`, `favicon-16.svg`, `favicon.ico`, `apple-touch-icon.png` | Versão pequena |
| `instaladores/icone.*` | Mesmo ícone nos instaladores e atalhos |
| `public/index.html`, `phone.css` | Favicon, topo e palco livre |
| `public/tv.html`, `tv.css` | Favicon, abertura e espera |
| `test/public.test.js` | Páginas têm favicon e logo, e os arquivos existem |
