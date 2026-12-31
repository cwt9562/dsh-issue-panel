# 0003 — DSH Issue Panel (DIP) rewrite

- Date: 2026-12-28
- Status: Accepted

## Context

The repository began as a fork of a larger, four-backend task panel built around a
persisted snapshot store, overview analytics, prompt injection and many independent
views. The product direction changed during design review: the panel should be a
workflow board backed by the ticket system, not a second ticket store. The user chose
an end-to-end DIP workflow with its own runtime skills, no new workflow-stage labels, a
focused Issue board, per-ticket quick buttons, and confirmed writes to real tracker/PR
signals.

## Decision

- Rewrite the package as `@cwt9562/dsh-issue-panel` (display name **Issue面板**, short
  name **DIP**), dropping the inherited domain code and the packaged `skills/` directory.
- Keep the host/client protocol in `src/protocol`, pure derivation and record parsing
  in `src/core`, GitHub, Gitea and local Markdown adapters in `src/adapters`, DSH
  assembly/RPC/skill registration in `src/host`, and the React panel in `src/client`.
- Keep Matt's triage labels and derive stages from assignee, PR, review, merge and close
  signals. A parent with children is an umbrella ticket; blockers are a badge plus
  disabled work starters. PR acceptance is shared through `evaluatePr` and bound to the
  current head.
- Support GitHub (`gh`), Gitea (REST with a `tea`/`GITEA_TOKEN` credential) and local
  Markdown (`.scratch/<feature>/issues`). Do not persist snapshots or maintain private
  workflow state; each open/refresh reads current facts.
- Register eleven `flow-*` runtime skills from the host. Keep Matt's `ask-matt`; provide
  `flow-guide` and the `flow-anything` dispatcher in addition to the eight stage skills
  and `flow-setup`.
- The panel has top-level Issue / PR / Wiki / 教程 / 环境检查 tabs. PR, Wiki and 教程
  are disabled placeholders. Issue contains only the workflow board and issue detail
  with confirmed write actions. UI copy is Chinese only.
- Use DIP's own package, RPC and tab identities (`@cwt9562/dsh-issue-panel`,
  `/api/dsh-issue-panel`, `dsh-issue-panel`). Saved tabs from inherited versions are not
  migrated; reopen the panel once after upgrading.

## Consequences

- Inherited snapshot caches, preference keys, source modules, historical docs and the
  packaged skill files are not part of the current tree.
- GitLab can be added later behind a new read/write adapter; it is not supported yet.
- PR and Wiki tabs, insights, timeline/evidence galleries remain follow-up work.
- `docs/agents/workflow.md` and this ADR describe the current system; the DIP UI design
  archive records the panel-specific decisions and screenshots.

## Update — Gitea support

Gitea is now a read/write backend alongside GitHub and local Markdown: REST reads
issues, dependencies, PR details, reviews and commit status, and REST writes assignees,
review requests, approvals/change requests, merges and closes using `GITEA_TOKEN` or
`tea`'s token. GitLab remains follow-up work.

## Update — snapshot cache

[ADR 0004](0004-persisted-snapshot-cache.md) supersedes the restriction on persisting
snapshots: the host now keeps a read-only, 1-hour-TTL snapshot cache per workspace in
DSH user-level storage (with in-memory fallback), while the ticket system remains the
single source of truth, manual refresh always reads remotely, and writes always read
fresh state before validating. The rest of this ADR remains in force.

## Update — list auto-refresh

[ADR 0005](0005-list-auto-refresh.md) adds list-only automatic refresh on top of ADR 0004's
snapshot cache: every 60 seconds while the list is visible, pausing when hidden, on other
tabs or in issue detail, with an immediate forced refresh on return. The rest of this ADR
remains in force.
