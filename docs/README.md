# Documentation

## Language policy

- **User documentation** is maintained in English, with the Simplified Chinese translation next to
  it as `*.zh-CN.md`. `README.md` and `GLOSSARY.md` are the canonical English files; their
  translations are `README.zh-CN.md` and `GLOSSARY.zh-CN.md`. Keep both files in sync.
- **Agent operating docs** (`AGENTS.md`, `docs/agents/*.md`) are English only: they configure the
  agent workflow and are not user documentation.
- **Flow skills are code**, registered at runtime from `src/host/skills/*.ts`. There is no
  packaged `skills/` directory.
- **Panel UI is Chinese only.** User-visible copy lives in `src/client/messages.ts`; `locale/`
  files are DSH package metadata, not a second UI language.
- **Working notes** under `docs/adr/`, `docs/design/`, `docs/research/`, plus `CONTRIBUTING.md`
  and `docs/local-issues.md`, keep the language they were written in. Notes dated before the
  Issue Flow rewrite are historical; they are not current implementation documentation.

## Guides

Paired documents (English canonical, `*.zh-CN.md` next to it):

| Topic                             | English                                                 | 简体中文                         |
| --------------------------------- | ------------------------------------------------------- | -------------------------------- |
| Project overview and installation | [README](../README.md)                                  | [README](../README.zh-CN.md)     |
| Domain terms                      | [GLOSSARY](../GLOSSARY.md)                              | [GLOSSARY](../GLOSSARY.zh-CN.md) |
| Workflow contract                 | [docs/agents/workflow.md](agents/workflow.md)           | English only                     |
| Local Markdown format             | [docs/local-issues.md](local-issues.md)                 | 中文                             |
| Issue tracker signals             | [docs/agents/issue-tracker.md](agents/issue-tracker.md) | English only                     |
| Triage labels                     | [docs/agents/triage-labels.md](agents/triage-labels.md) | English only                     |
| Domain docs layout                | [docs/agents/domain.md](agents/domain.md)               | English only                     |

Other docs (kept in their current language):

- [CONTRIBUTING.md](../CONTRIBUTING.md) — development and release guide
- [ADR 0003](adr/0003-issue-flow-rewrite.md) — the current rewrite decision

## Historical notes

These predate the Issue Flow rewrite and are kept for background only. Their
referenced files, four-backend design, snapshot store, analytics and prompt
views no longer exist:

- [ADR 0001](adr/0001-versioned-folder-snapshot-store.md) — old snapshot library decision
- [ADR 0002](adr/0002-client-side-ticket-search.md) — old client-side search decision
- [docs/design/](design/) — old panel-follow and detail write protocol notes
- [docs/research/](research/) — DSH API and backend research from the old plugin

Agent operating docs (English only):

- [Issue tracker and spec workflow](agents/issue-tracker.md)
- [Triage labels](agents/triage-labels.md)
- [Domain docs](agents/domain.md)
