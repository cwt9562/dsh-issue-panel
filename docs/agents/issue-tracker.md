# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

This workspace currently uses the local backend so Issue Flow can show the sample
tickets in `.scratch/issue-flow-demo/issues/`. The GitHub tracker document that was
here before is preserved in [issue-tracker.github.md](issue-tracker.github.md).

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- `Parent: NN` marks a child ticket in the same feature; `Blocked by: NN, NN` marks blocking tickets. The full format and chronology rules are in [local-issues.md](../local-issues.md)
- `Labels:` (or `Tags:`) and `Milestone:` are optional display-only fields; they do not change local stage derivation
- Comments and conversation history append to the bottom of the file under a `## Comments` heading
- Local mode is single-user: there is no assignee, no “in progress” state, and no PR or merge signal; handoff and acceptance sections carry delivery evidence

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed). For a spec use `spec.md`; for a ticket use `issues/<NN>-<slug>.md`.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly. `Status:`, `Parent:` and `Blocked by:` live near the top; evidence records are the `## 交付` / `## Handoff` and `## 验收` / `## Acceptance` sections.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.

## Issue Flow signals

Issue Flow adds no workflow-stage labels and does not keep private workflow state.
See [workflow.md](workflow.md) for the stage table and [local-issues.md](../local-issues.md)
for the exact file format.

- `Status: needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` choose the early stages; `resolved` is closed and `wontfix` is abandoned.
- A new `## 交付` (or `## Handoff`) record moves a ticket to **待验收**. A later `## 验收` (or `## Acceptance`) record decides **待结票** or **待实现** (rejected). A newer handoff makes an older acceptance stale.
- A parent with children is a **总票** while any child is open, and **待结票** once all children are closed.
- Panel writes only append an acceptance record, or set `Status: resolved` after acceptance. Every write is confirmed first.
