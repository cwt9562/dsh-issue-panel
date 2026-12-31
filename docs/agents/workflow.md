# DIP workflow

This repository uses **DIP**, delivered by the DSH plugin
`@cwt9562/dsh-issue-panel`. The plugin supplies the runtime `flow-*` skills and
shows the derived workflow in its right-sidebar panel. The ticket system, not
the panel, remains the source of truth.

## Stages

```
登记 → [分析] → 定票 → [拆票] → [指派] → 实现 → [验收] → 结票
```

Steps in brackets are optional. Keep one stage moving at a time; stop at a
human gate instead of running ahead.

Bug tickets follow their own skill path: a ticket labelled `bug` uses `/flow-fix`
from analysis through fix delivery instead of the generic
`/flow-triage-grill` → `/flow-to-spec` → `/flow-impl` sequence. It diagnoses,
gets the user's confirmation and fixes in one skill; acceptance and closing are
still handled by `/flow-verify` and `/flow-close`. The generic flow skills stay
available when the user explicitly chooses them.

| Stage | Primary skill        | Done when                                                        |
| ----- | -------------------- | ---------------------------------------------------------------- |
| 登记  | `/flow-to-issue`     | the original situation and request are captured as a ticket      |
| 分析  | `/flow-triage-grill` | facts are checked, the problem and options are understood        |
| 定票  | `/flow-to-spec`      | the user confirms the spec and its acceptance criteria           |
| 拆票  | `/flow-to-tickets`   | independently deliverable child tickets and blocking edges exist |
| 指派  | `/flow-assign`       | an owner and the right ready-for-* label are set                 |
| 实现  | `/flow-impl`         | code, checks, e2e evidence and a delivery exist                  |
| 验收  | `/flow-verify`       | the fixed revision is accepted or rejected against the criteria  |
| 结票  | `/flow-close`        | the accepted revision is merged and the ticket is closed         |

## Labels and derived stage

Do **not** add workflow-stage labels. Use the existing Matt labels described in
[triage-labels.md](triage-labels.md): `needs-triage`, `needs-info`,
`ready-for-agent`, `ready-for-human`, `wontfix`, `bug` and `enhancement`.

The panel derives the stage from strong signals first:

- a closed ticket is **已关闭**; `wontfix` is **已废弃**;
- a parent with child tickets is a **总票**. While any child is open it stays
  there with a progress count and a 聊聊 primary; once every child is closed it
  becomes **待结票**;
- an unresolved `Blocked by` is only a badge. It never changes the stage; it
  disables the implementation option (`/flow-impl` or `/flow-fix`) and changes a
  blocked primary to 聊聊;
- on GitHub and Gitea, an open PR is **实现中** while it is a draft, **待验收** once it is
  ready, and **待结票** when its current head is accepted; a requested change is
  **实现中** again. A merged PR with its issue still open is also **待结票**;
- without an open PR, an assignee means **实现中**; otherwise
  `needs-info` / `ready-for-*` / `needs-triage` choose the earlier stage. A
  ticket without any status label is **待分析** (analysis and spec share this
  state because there is no separate "specified" label);
- local Markdown is single-user: it has no assignee and never shows
  **实现中**. Its `Status:` chooses the early stages; a newer handoff record
  moves it to **待验收**, and a later acceptance chooses **待结票** or
  **待实现** (rejected).
- a `bug` ticket uses `/flow-fix` as the primary skill in **待分析**,
  **待补充**, **待实现** and **实现中**; its menu keeps 聊聊 and helper skills
  only and drops `/flow-triage-grill`, `/flow-to-spec`, `/flow-to-tickets`,
  `/flow-assign` and `/flow-impl`. Other tickets keep `/flow-triage-grill` in
  **待分析**, `/flow-impl` in **待实现**/**实现中** and their existing menus.
  **待验收** still puts `/flow-verify` first and **待结票** `/flow-close`.

`needs-*` and `ready-for-*` labels describe readiness, not ownership. Keep
`ready-for-*` when work starts; the assignee/PR signal shows that it started.

`/flow-impl` claims the ticket for the current user at start when it has no
assignee: GitHub via `gh issue edit <n> --add-assignee @me`; Gitea via the REST
`assignees` endpoint after resolving the current login and credentials without
printing the token. Existing assignees and status labels are left untouched.
A failed claim is reported and does not block implementation; local Markdown has
no assignee and skips the claim. After the claim, the panel derives **实现中** on
its next refresh (at most 60 seconds while the list is visible; returning to the
list, the page becoming visible again, or a manual refresh is immediate).
`/flow-fix` claims at the same point in its own flow: only after the user has
confirmed the diagnosis and acceptance criteria and the ticket is set to
`ready-for-*`, and before changing code. It follows the same claim rules above;
a precondition check or confirmation that has not passed must not claim.

## Bug flow (`/flow-fix`)

A ticket carrying the `bug` type label uses `/flow-fix` by default from
**待分析**/**待补充** to fix delivery. The skill:

- verifies the type label; a non-bug ticket stops, and a clearly mislabelled
  one is corrected to the other mapped type with the reason recorded before
  stopping; when unsure it leaves the label and asks;
- stops when the ticket has an unresolved blocker;
- reproduces and diagnoses with `/diagnosing-bugs`, sets `needs-info` when the
  reporter must supply information (the only status change allowed before
  confirmation), and records `## 诊断与修复方案` on the ticket: root cause, fix
  direction, verifiable acceptance criteria (including reproduction and
  regression checks) and open unknowns. GitHub/Gitea use a new comment; local
  Markdown appends a section;
- gets the user's confirmation of the root cause, fix direction and acceptance
  criteria before changing any other label, the assignee or code;
- after confirmation replaces `needs-triage`/`needs-info` with exactly one
  `ready-for-*` (`ready-for-agent` when an AFK agent can finish, otherwise
  `ready-for-human`), claims an unassigned GitHub/Gitea ticket, and continues
  in the same session;
- fixes with `/tdd` (a failing reproduction test first), leaves end-to-end
  evidence, then delivers a ready PR with `Closes #N` or a local `## 交付`
  record and stops. It never accepts, merges or closes; the next step is
  `/flow-verify`;
- when invoked again on the same ticket, resumes from the diagnosis record,
  labels and PR/delivery signals instead of re-diagnosing;
- stops and asks the user to choose an explicit generic-flow skill (or correct
  the type) when the fix turns out to cross module/contract boundaries or is
  really a new feature.

`/flow-fix` is not a verification or closing skill. Acceptance stays bound to
the revision and follows the rules below; `/flow-to-spec`, `/flow-to-tickets`,
`/flow-assign` and `/flow-impl` are not blocked on bug tickets when the user
explicitly invokes them, though `flow-impl` still expects a confirmed spec and
acceptance criteria.

## PR acceptance

Acceptance is bound to a revision. A PR is accepted only when at least one
non-author review currently approves its **current head** and no current
review requests changes. A later commit makes older approvals stale. A
dismissed review removes that reviewer's earlier approval. Changes requested
send the ticket back to implementation.

The implementation step owns commits and pushes the PR (or local handoff) as
its delivery. Code review is an optional check inside `/flow-verify`, not the
automatic end of `/flow-impl`. Closing uses the accepted revision: merge it if
needed, then close the ticket with a closing note. Do not merge an unaccepted
head or silently replace the accepted changes.

Acceptance is required when someone else implemented the ticket. When the
same person implemented it, verification may be skipped only when the user
explicitly chooses that; closing still needs confirmation.

## Worktrees

`flow-impl` and `flow-fix` can start each ticket in its own Git worktree. It is
opt-in: the DIP plugin config `autoWorktree` is a boolean and
defaults to `false`. With it off, they keep committing to the current branch and
never fetch, create or switch a worktree. Enable it in the plugin's config row:

```yaml
- id: '@cwt9562/dsh-issue-panel'
  name: '@cwt9562/dsh-issue-panel'
  config:
    autoWorktree: true
```

When it is on, `/flow-impl` and `/flow-fix` ensure the ticket's worktree before
changing code. Registration, analysis, spec, splitting, verification and
closing do not trigger it; `/flow-fix` does not create a worktree while it is
still diagnosing or waiting for confirmation.

- **Main ticket**: a child ticket defaults to its parent's branch and
  worktree; only an explicit instruction to build the child separately gives
  it its own. A ticket without a parent uses itself.
- **Name**: `<type>/<N>-<slug>`, where `N` is the ticket number (GitHub/Gitea)
  or local ticket file number, and the required `slug` is a short English
  kebab-case slug from the main ticket's title. `type` follows the main
  ticket's labels: `bug` → `fix`, else `enhancement` → `feat`, else `chore`.
  The branch name is also the DSH worktree `name`; the directory is
  `.agents/worktrees/<type>/<N>-<slug>`.
- **Create**: fetch only the default branch (`git fetch origin main` in this
  repo; the default branch and remote default to the remote HEAD and
  `origin`), then branch from the updated `origin/<default>` without moving
  local `main`. A failed fetch stops with an error: no worktree is created
  and the stale local `main` is not used. With DSH's worktree capability on
  (the current session has the `enter_worktree` tool), call
  `enter_worktree({ name, from: 'origin/<default>' })`; otherwise run
  `git worktree add .agents/worktrees/<type>/<N>-<slug> -b <type>/<N>-<slug> origin/<default>`
  and work in that directory. A child sharing its parent does not fetch or
  create again. DSH's `forge-session` keeps binding PRs from the same
  session's `git push` / `gh pr create` output.
- **Reuse**: a session already in the target worktree, or a target path that
  is a registered worktree on the expected branch, reuses it without fetch
  or creation. An existing branch without a worktree is attached with
  `git worktree add <path> <branch>`.
- **Conflicts**: an occupied path that is not a registered worktree, a
  different branch, or a branch checked out elsewhere stops with a report;
  nothing is deleted, overwritten or switched. A session in another ticket's
  worktree that needs a different one stops and asks for a new session from
  the main checkout.

## Gates and skills

These are human gates; stop and ask instead of continuing past them:

- `/flow-to-spec` restates the request and gets the user's confirmation before
  publishing the spec and acceptance criteria;
- `/flow-fix` gets the user's confirmation of root cause, fix direction and
  acceptance criteria before setting `ready-for-*`, claiming and changing
  code;
- a rejected acceptance goes back to `/flow-fix` for a bug ticket or
  `/flow-impl` for the generic flow; new scope goes back to `/flow-to-spec` or
  `/flow-triage-grill`;
- `/flow-close` confirms before merging or closing. Review reminders and merge
  choices follow the repository settings and the user's choice.

Use `/flow-guide` for read-only navigation ("what next?") and `/flow-anything`
as the chat dispatcher. `flow-anything` advances one stage and stops at the
next human gate. Explicitly named skills always win, though unmet gates should
be pointed out.

`/flow-setup` incrementally adds DIP to an existing Matt setup. It runs
only when invoked; opening a folder does not run it. It borrows the
"explore → confirm → draft → write" approach, it does not call Matt's setup as
a substitute. Existing `docs/agents/{issue-tracker,triage-labels,domain}.md`,
their custom options and the `## Agent skills` block are authoritative: setup
preserves them and only adds the missing `workflow.md` and `### Workflow`
pointer. The direct adapters are GitHub, Gitea and Local Markdown. If the existing
tracker declaration is GitLab or another unsupported tracker, setup stops without
writing and reports that there is no adapter for that backend yet. Matt's skills
remain available for the stage helpers they
already do well, including `grilling`, `diagnosing-bugs`, `research`,
`prototype`, `wayfinder`, `tdd`, `code-review`, `pr`, `handoff`, `wait-what` and
`retro`. End-to-end verification is a shared checklist in implementation and
acceptance, not a separate skill. Do not create a skill just for stretching a
target.

`/flow-to-issue` registers the original facts and infers the type from the
reported situation and request. A clear case gets the mapped `bug` or
`enhancement` label directly; when both are plausible it asks once with a
recommendation and waits for an answer before creating the ticket. A successful
registration creates the ticket with `needs-triage` (GitHub/Gitea label, or local
`Status: needs-triage` plus the mapped type in `Labels:`) and exactly one type
label from `triage-labels.md`; it never leaves the type empty or adds both. If
the mapping is missing, unreadable, lacks either the bug or enhancement role,
or the mapped label does not exist on the tracker, registration stops and
reports what is missing instead of guessing a default or creating labels. It
still does not analyse, design, split, assign or set `ready-for-*`.

During analysis, `/flow-triage-grill` checks the type label. When the evidence
clearly shows it is wrong, it replaces the label with the other mapped type and
records the reason in the analysis; when the type is merely uncertain it leaves
the label unchanged.

### Asking the user

Every `flow-*` skill must wait indefinitely when it asks the user a question
through the ask tool:

- If the tool schema has no `timeout` parameter (the default blocking mode),
  call it normally and do not pass a `timeout` parameter.
- If the schema has a `timeout` parameter (timed mode), pass `timeout: -1`.
  Do not omit it and fall back to the default 120 seconds, and do not pass any
  finite timeout.
- Do not perform the next step that depends on the answer (such as creating a
  ticket, confirming a spec, splitting or assigning, merging or closing) until
  the user replies. A `pending` result is not an answer, approval, or skip:
  stop and wait for the user's real reply before continuing.

## Local Markdown

The local backend uses `.scratch/<feature>/issues/NN-slug.md` and
`.scratch/<feature>/spec.md`. Use `Status:`, `Parent:` and `Blocked by:` as
described in [local-issues.md](../local-issues.md). Do not invent a branch or a
commit requirement for local work: evidence lives at repository-relative paths
(prefer `.scratch/<feature>/evidence/`).

Append handoff and acceptance records as readable Markdown sections. Chinese
titles and field names are the default; English are accepted too.

```md
## 交付

- 时间：2026-12-28T11:00:00+08:00
- 改动：src/a.ts, src/b.ts
- 证据：.scratch/demo/evidence/01.png
- 谁：阿明
- 备注：可选

## 验收

- 时间：2026-12-28T11:30:00+08:00
- 结论：通过
- 谁：小美
- 备注：可选
```

Fields: `时间`/`Time`/`At`, `改动`/`Changed`, `证据`/`Evidence`,
`结论`/`Verdict`, optional `谁`/`By`, optional `备注`/`Note`. The headings may
also be `## Handoff` and `## Acceptance`. Sort records by time; an acceptance
is valid only after an earlier handoff. A newer handoff invalidates an earlier
acceptance. Accepted is `通过`/`accepted`; rejected is `打回`/`rejected`.

## Panel and actions

The panel's top tabs are Issue, PR, Wiki, 帮助 and 环境检查. PR, Wiki and 帮助
are intentionally disabled placeholders in this version. The Issue tab is only the
workflow board: a single tree-shaped list with a compact workspace header,
search by title or number, single-select assignee and milestone filters, and
a single connected group of five status filters (全部, 未关闭 by default, 待收尾,
已阻塞, 已关闭) with counts computed after the other filters. In the wide
layout (container wider than 400px) each ticket uses at most two lines:
reference and title, Chinese status label and quick button; assignee, type,
milestone, other tags and relative update time. Other tags collapse into `+N`
when they do not fit, and each depth adds 14px. At container widths up to
400px (including the 300px minimum sidebar) the row uses three single-line
parts: reference and title (the title ellipsizes and reveals the full text on
hover); assignee left with the Chinese status label and quick button right;
type, milestone and other tags left with relative update time right. Other
tags collapse into `+N`; the time remains on the third row when there are no
tags. A root leaf reserves no empty arrow gutter; parents use the 16px slot
for their arrow, and each child depth adds 8px. A blocked ticket shows 被阻塞
instead of its status label. The row status label follows the derived stage so
it agrees with the quick button on the same row (for example 待结票 with 结票);
at the ready stage the tracker label still distinguishes `ready-for-agent`
待实现 from `ready-for-human` 待人工, while every other stage uses the
stage name (待分析, 待补充, 实现中, 待验收, 待结票, 总票, 已关闭, 已废弃). Rows
without a status label still show the derived stage, and the raw tracker status
label stays available as the hover title. Types and other tags keep their
original text. Only
the reference and title open detail; rejected and child progress stay in
detail. Filtering keeps ancestors as context. The quick button on each ticket
opens a **new session** with a prefilled prompt: its front is the primary
skill; its arrow opens a menu with 聊聊 first and then the skills that match
the stage. The main button, arrow and menu items carry icons. It never sends
the prompt automatically. A blocked ticket disables starting work.

Issue detail shows the derived reasons, next step, body, relationships, PR
state, local records and controlled write buttons. GitHub writes use `gh`; Gitea
writes use REST with `GITEA_TOKEN` or the `tea` login for the remote host. Both
cover assignment, review request, approve/request-changes, merge and close, and
always confirm first. Local writes append an acceptance record or set `Status:
resolved`. These write the real signals the tracker already uses; the plugin
does not keep private workflow state.

The environment check only covers core blockers: the ticket backend, these
setup documents and the `flow-*` skills. Re-run `/flow-setup` if it reports
missing workflow documents.

## Evidence

State what changed, where the evidence is, and what could not be verified.
Acceptance checks the same criteria on the fixed revision and may rerun a key
path. Do not claim "done" from a build alone; include real user-path evidence
or mark it explicitly as unverified.
