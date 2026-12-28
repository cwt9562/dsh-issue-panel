# 0003 — Issue Flow rewrite

- Date: 2026-12-28
- Status: Accepted
- Supersedes: ADR 0001, ADR 0002 and the pre-Issue-Flow notes under
  `docs/design/` and `docs/research/`

## Context

The old MattWorkflow plugin was a four-backend task panel built around a
persisted snapshot store, overview analytics, prompt injection and a large set
of views. The product direction changed during design review: the panel should
be a workflow board backed by the ticket system, not a second ticket store.
The user chose an end-to-end Issue Flow with its own runtime skills, no new
workflow-stage labels, a focused Issue board, per-ticket quick buttons, and
confirmed writes to real tracker/PR signals.

## Decision

- Rewrite the package as `@cwt9562/dsh-issue-flow` (display name **Issue Flow**),
  dropping the old domain code and the packaged `skills/` directory.
- Keep the host/client protocol in `src/protocol`, pure derivation and record
  parsing in `src/core`, GitHub, Gitea and local Markdown adapters in `src/adapters`,
  DSH assembly/RPC/skill registration in `src/host`, and the React panel in
  `src/client`.
- Keep Matt's triage labels and derive stages from assignee, PR, review, merge
  and close signals. A parent with children is an umbrella ticket; blockers are
  a badge plus disabled work starters. PR acceptance is shared through
  `evaluatePr` and bound to the current head.
- Support GitHub (`gh`), Gitea (REST with a `tea`/`GITEA_TOKEN` credential) and
  local Markdown (`.scratch/<feature>/issues`). Do not persist snapshots or
  maintain private workflow state; each open/refresh reads current facts.
- Register eleven `flow-*` runtime skills from the host. Keep Matt's `ask-matt`;
  provide `flow-guide` and the `flow-anything` dispatcher in addition to the
  eight stage skills and `flow-setup`.
- The panel has top-level Issue / PR / Wiki / 环境检查 tabs. PR and Wiki are
  disabled placeholders. Issue contains only the workflow board (tree layout
  by default, stage grouping optional), plus-detail and confirmed write
  actions. UI copy is Chinese only.
- Preserve persisted tab state keys (`TAB_ID` / `TAB_KIND`) even though the
  package name changed, so existing saved tabs open the new component instead
  of becoming orphans.

## Consequences

- Old snapshot caches and preference keys are not migrated; the `source` tree
  and the packaged skill files are intentionally absent.
- Gitea was added after the initial rewrite (see the update below). GitLab can be
  added later behind a new read/write adapter; it is not supported yet.
- PR and Wiki tabs, workflow insights, timeline/evidence galleries,
  auto-refresh and a persisted cache remain follow-up work.
- Pre-Issue-Flow ADRs, design notes and research notes are historical reading
  only; `docs/agents/workflow.md` and this ADR describe the current system.

## Update — Gitea support

Gitea is now a read/write backend alongside GitHub and local Markdown: REST reads
issues, dependencies, PR details, reviews and commit status, and REST writes
assignees, review requests, approvals/change requests, merges and closes using
`GITEA_TOKEN` or `tea`'s token. GitLab remains follow-up work. The other
consequences above still stand.
