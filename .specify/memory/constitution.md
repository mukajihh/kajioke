# Constituição do Karaokê Central

Versão 1.0.0 · Ratificada em 2026-12-07

Princípios que toda especificação, plano e alteração de código deste projeto deve respeitar.
Quando um plano violar um princípio, a violação precisa estar justificada na seção
"Verificação da Constituição" do `plan.md` correspondente.

## I. Local primeiro

O sistema roda inteiramente no computador da festa. Não há servidor na nuvem, conta,
login nem banco de dados externo. A única dependência de internet é o próprio YouTube
(vídeos e busca) e o provedor de letras. Se a internet cair, a fila e a interface
continuam funcionando.

## II. Multiplataforma

O computador central pode ser Windows, macOS ou Linux. Só usamos Node.js LTS e
dependências JavaScript puras (sem binários nativos, sem ffmpeg, sem Python).
A instalação é `npm install` + `npm start`.

## III. Zero atrito para quem canta

Quem está no celular abre um endereço (ou lê um QR code) e já pode buscar e
enfileirar. Sem instalar app, sem cadastro. Toda ação no celular deve caber em
no máximo 3 toques.

## IV. A TV é para ser vista de longe

A tela da TV usa fonte grande, alto contraste e nenhuma interação obrigatória
durante a festa além de um único clique inicial (exigência de autoplay dos navegadores).

## V. Respeito às plataformas de conteúdo

Os vídeos tocam pelo player oficial incorporado do YouTube (IFrame API). Não baixamos,
não extraímos áudio e não removemos anúncios. Letras vêm de fontes abertas (LRCLIB)
e são exibidas, não redistribuídas.

## VI. Especificação antes de código

Toda funcionalidade nova nasce como `specs/NNN-nome/spec.md` (o quê e por quê),
evolui para `plan.md` (como) e `tasks.md` (passos), e só então vira código.
Cada tarefa vira uma issue no GitHub que referencia a spec.

## VII. Testável e simples

Lógica pura (fila, parser de letras, limpeza de títulos) fica em módulos sem efeitos
colaterais e com testes `node:test`. Sem framework de front-end: HTML, CSS e JS
puros servidos estaticamente. Nada de build step.

## Governança

Mudanças nesta constituição exigem PR próprio, incremento de versão (semver) e
atualização dos planos afetados.
