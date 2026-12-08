# 🎤 Karaokê Central

Transforma um computador ligado à TV numa central de karaokê. Os vídeos vêm do YouTube,
a letra aparece sincronizada na tela e qualquer pessoa no mesmo Wi-Fi monta a fila pelo celular.

> Em construção — veja a especificação em [`specs/001-karaoke-mvp`](specs/001-karaoke-mvp/spec.md).

## Como este projeto é desenvolvido

Usamos **Spec-Driven Development**:

| Artefato | Papel |
|---|---|
| [`constitution.md`](.specify/memory/constitution.md) | Princípios inegociáveis |
| [`spec.md`](specs/001-karaoke-mvp/spec.md) | O quê e por quê (histórias, requisitos, critérios de sucesso) |
| [`plan.md`](specs/001-karaoke-mvp/plan.md) + [`research.md`](specs/001-karaoke-mvp/research.md) | Como, e por que dessas escolhas |
| [`data-model.md`](specs/001-karaoke-mvp/data-model.md), [`contracts/`](specs/001-karaoke-mvp/contracts/) | Modelo de dados e contratos HTTP/Socket |
| [`tasks.md`](specs/001-karaoke-mvp/tasks.md) | Tarefas, cada uma vira uma issue |
| [`quickstart.md`](specs/001-karaoke-mvp/quickstart.md) | Roteiro de validação manual |
