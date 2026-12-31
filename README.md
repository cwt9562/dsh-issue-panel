# DSH Issue Panel (DIP)

DSH Issue Panel (DIP, shown as **Issue面板** in the plugin menu) is a DeepSeek Harness
(DSH) plugin for moving tickets through a clear workflow without leaving the right
sidebar. The ticket system stays the source of truth: existing Matt Pocock triage labels,
assignees, pull requests, reviews and closing signals determine where a ticket stands.
DIP **does not create workflow-stage labels**.

[中文说明](README.zh-CN.md)

## What it does

Open **Issue面板** from the `+` menu in the right sidebar. The panel top tabs are
**Issue / PR / Wiki / 帮助 / 环境检查**; PR, Wiki and 帮助 are disabled placeholders for now.

The Issue tab is a workflow board:

- **A single tree-shaped list**, with parent and child tickets and collapse/expand. Only
  parents show a collapse arrow; filtering keeps ancestors as context.
- A compact workspace header with backend, data time, a **刷新** button with both
  icon and text, then **登记** on its right.
- Search matches title or number only. Single-select assignee and milestone dropdowns
  include **未指派** and **无里程碑**.
- A single connected status group with five options: **全部**, **未关闭** (default),
  **待收尾** (awaiting acceptance + closing), **已阻塞** (active with unresolved blockers)
  and **已关闭** (closed + abandoned). Each option shows a count computed after the other
  filters; **全部** counts every ticket left by those filters. **清除** resets every
  filter and the status option.
- In the regular wide layout, each ticket uses at most two lines. Line one: `#1` (no zero
  padding) and the title, then the Chinese status label and the split quick button. Line two:
  assignee, type, milestone, other tags and relative update time. Other tags collapse into
  `+N` when they do not fit. A blocked ticket shows **被阻塞** instead of its raw status
  label; rejected and child progress stay in detail. Only the reference and title open
  detail.
- When the board container is at most 400px wide (including the 300px minimum sidebar),
  each ticket switches to three fixed single-line rows: reference and title (the title
  ellipsizes and shows the full text on hover); assignee on the left with the Chinese
  status label and quick button on the right; type, milestone and other tags on the left
  with relative update time on the right. Other tags collapse into `+N`; the time stays on
  the third row even when the ticket has no tags. A root leaf gets no empty arrow gutter;
  only parent rows reserve the 16px slot for their arrow, and child rows sit 8px deeper
  per level. Wide rows keep their original two lines, 14px depth step and toggle slot.
- The row status label follows the derived stage: 待分析, 待补充, 待实现 / 待人工,
  实现中, 待验收, 待结票, 总票, 已关闭, 已废弃. At the ready stage the tracker still
  distinguishes `ready-for-agent` → 待实现 and `ready-for-human` → 待人工; rows
  without a status label show the derived stage. For generic tickets the quick button
  reads 分析 / 实现 / 验收 / 结票 / 聊聊 to match the stage; bug tickets keep the same
  status labels but their quick button reads 修复 (`/flow-fix`). Types and other tags
  keep their original text, and hovering a status shows the raw tracker status label.
- A **登记** button that opens a new session with `/flow-to-issue` prefilled.
- **One quick button per ticket.** Its front is the primary skill for the current stage;
  clicking it opens a new session with that skill prefilled. The arrow opens a menu with
  **聊聊 first**, then the flow and helper skills that match this stage. The prompt only
  contains the skill gesture, ticket reference and title. Nothing is sent automatically.
  The main button, arrow and menu items carry icons. Starting work is disabled while an
  unresolved blocker exists. For a `bug` ticket the primary is `/flow-fix` in
  待分析/待补充/待实现/实现中, and its menu keeps 聊聊 plus helper skills only; generic flow
  skills remain available when typed explicitly.

Click a ticket's reference or title to see the derived stage and its reasons, the next step, the ticket body,
parent/children, associated pull requests (head, checks, review verdict), local delivery
and acceptance records, and controlled actions. GitHub actions cover claim/assign, request
review, approve, request changes, merge and close; local actions append an acceptance
record or set `Status: resolved`. Every write asks for confirmation and writes the
tracker/PR signal itself, not private plugin state.

**环境检查** checks only the three core blockers: the ticket backend, the `/flow-setup`
documents and the `flow-*` skills. It can be rechecked at any time.

## Workflow skills

The plugin registers these runtime skills:

| Skill               | Chinese label | Purpose                                                                                      |
| ------------------- | ------------- | -------------------------------------------------------------------------------------------- |
| `flow-to-issue`     | 登记          | Capture the original situation and request; create a `needs-triage` ticket only              |
| `flow-triage-grill` | 分析          | Check facts, interview for decisions, diagnose and explore                                   |
| `flow-fix`          | 修复          | Bug flow: diagnose, confirm root cause/fix/acceptance, fix and deliver (ready PR or handoff) |
| `flow-to-spec`      | 定票          | Restate the request, confirm it, publish the spec and acceptance criteria                    |
| `flow-to-tickets`   | 拆票          | Split the spec into independently deliverable tickets and blocking edges                     |
| `flow-assign`       | 指派          | Set the implementer and the right `ready-for-*` label                                        |
| `flow-impl`         | 实现          | TDD, end-to-end evidence, commits and a PR or local handoff                                  |
| `flow-verify`       | 验收          | Verify a fixed revision against the criteria; accept or reject                               |
| `flow-close`        | 结票          | Merge the accepted revision, then close the ticket                                           |
| `flow-setup`        | 初始化        | Incrementally add DIP docs on top of an existing Matt setup                                  |
| `flow-guide`        | 导航          | Read-only answers about the next step or skill                                               |
| `flow-anything`     | —             | Chat dispatcher: advances one stage, then stops at the next human gate                       |

The normal path is
`登记 → [分析] → 定票 → [拆票] → [指派] → 实现 → [验收] → 结票`; brackets mark optional
steps. Spec confirmation, acceptance and merge/close are human gates. Commit belongs to
implementation and the PR is its exit. Verification is bound to the current PR head;
later commits invalidate earlier approvals. Acceptance is required when someone else
implemented the ticket.

Tickets labelled `bug` use the dedicated `/flow-fix` skill from diagnosis through fix
delivery: reproduce and diagnose → confirm root cause, fix direction and acceptance
criteria → set `ready-for-*` → claim and fix → deliver a ready PR or local handoff, then
stop. They share `/flow-verify` and `/flow-close` afterwards. The generic flow skills
remain explicitly callable on bug tickets; the panel menu does not offer them by default.

Matt's existing skills remain usable as helpers (`grilling`, `diagnosing-bugs`, `research`,
`prototype`, `wayfinder`, `tdd`, `code-review`, `pr`, `handoff`, `wait-what`, `retro`).
`ask-matt` is **not** overwritten: `flow-guide` is DIP's own navigation skill.
End-to-end verification is a shared checklist, not a separate skill.

The repository contract is in [`docs/agents/workflow.md`](docs/agents/workflow.md). The
`/flow-setup` skill writes and updates the docs under `docs/agents/`, the matching
`AGENTS.md` pointers and, on GitHub or Gitea, missing default labels. It explores first, shows a
draft and asks before writing.

`/flow-setup` is compatible with an existing Matt setup: it treats existing
`docs/agents/{issue-tracker,triage-labels,domain}.md`, the `## Agent skills` block in
`CLAUDE.md`/`AGENTS.md`, and any custom options as authoritative. It only adds the
missing DIP workflow document and `### Workflow` pointer; it does not replace
Matt's files, reword their templates or reset custom label mappings. It does not run
automatically when you open a folder — invoke it in a conversation for that repository.
For an existing Matt setup, opening the folder is enough for the panel to read GitHub,
Gitea or Local Markdown tickets; run `/flow-setup` only to add the workflow docs.

## Backends

- **GitHub** — reads with `gh` (GraphQL issue/PR snapshot) and writes with `gh`. No new
  labels are introduced. The stage is derived from labels, assignee, PR draft/ready state,
  reviews at the current head, merge and close signals.
- **Gitea** — reads the repository through its REST API (paginated issues and PRs, PR
  details and reviews for linked PRs, dependencies for open issues) and writes assignment,
  review, merge and close signals over REST. It uses `GITEA_TOKEN` first, then the matching
  login in `tea`'s `config.yml` (`%LOCALAPPDATA%\tea\config.yml` on Windows or
  `$XDG_CONFIG_HOME/tea/config.yml`). The token is never printed. It expects the repository
  conventions `Part of #N` (first line of a child ticket) and `Closes #N` in a PR body;
  blocked state comes from Gitea's native dependencies. Open issues make one dependency
  request each, so a large repo takes correspondingly longer to refresh.
- **Local Markdown** — `.scratch/<feature>/issues/NN-slug.md`, using `Status:`, `Parent:`,
  `Blocked by:` and append-only delivery/acceptance sections. Local mode is for one person:
  there is no assignee and no “in progress” stage; no branch, commit or SHA is assumed.
  See [`docs/local-issues.md`](docs/local-issues.md).

GitLab is not supported yet. If a repository's `docs/agents/issue-tracker.md` declares
GitLab or another unsupported tracker, the panel and environment check say so explicitly
instead of showing an empty local board; the existing tracker docs are left untouched.
Each workspace keeps its latest successful snapshot for up to 1 hour in DSH user-level
storage (falling back to memory when that service is unavailable), so reopening the
panel within the TTL does not read remotely. The **刷新** button always reads current
state, every write first forces a fresh read, and opening a write confirmation dialog
uses a forced fresh snapshot. If an expired or forced refresh fails, the last successful
snapshot is shown with a warning. Local Markdown is never cached. While the issue list is
visible, the panel forces a live snapshot every 60 seconds; auto-refresh pauses when the
page is hidden, on other top tabs, or in issue detail, and refreshes immediately on return.

A parent ticket with children is an **总票**: it shows progress and stays on 聊聊 while any
child is open; once all children close it becomes **待结票** with `/flow-close` as primary.
An unresolved `Blocked by` only shows a badge: the stage is unchanged, work-starting skills
are disabled, and a blocked primary becomes 聊聊.

## Install and try it

Requirements: DSH (the desktop/web build that provides `slots`, `sidebarRightTabs`,
`uiWorkspace`, `connection`, `subprocess` and the `skills` registry) and Node 24 + pnpm 11
for development. The package is `@cwt9562/dsh-issue-panel`, the display name is
**Issue面板** and the short name is **DIP**.

From this checkout, the desktop profile is currently installed as a local link:

```bash
dsh plugin --profile <profile> add link:<absolute-path-to-this-checkout>
```

You can also install the folder from DSH's Plugins page. Once the package is published,
install it by name:

```bash
dsh plugin --profile <profile> add @cwt9562/dsh-issue-panel
```

Then open the right sidebar's `+` menu and choose **Issue面板**. After upgrading from a
pre-rename version, reopen the tab once. In a repository conversation, run `/flow-setup`
once to add or refresh the workflow docs. If the repository already has a Matt setup with
GitHub, Gitea or Local Markdown, the panel works before that and setup only adds the DIP
layer; this repository already has both.

## Development

```bash
pnpm install
pnpm build          # lib/index.js and lib/client.js
pnpm check          # format, lint, typecheck, dependencies, file size, tests + coverage
pnpm test:watch
pnpm dev            # build watcher (HMR config instructions are printed by the script)
```

Architecture at a glance:

- `src/protocol` — shared names, types, RPC methods and `evaluatePr`.
- `src/core` — pure stage derivation, skill advice and local record parsing/writing.
- `src/adapters` — GitHub (`gh`), Gitea (REST) and local Markdown readers/writers.
- `src/host` — DSH entry: runtime skill registration, RPC, environment check and actions.
- `src/client` — React panel, in Chinese UI copy via `src/client/messages.ts`; theme colors
  use DSH `--dsw-*` variables.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for standards and release notes, and
[`docs/README.md`](docs/README.md) for the documentation index.

## Current limits

- UI copy is Chinese only (the catalogs under `locale/` are package metadata for the host).
- PR, Wiki and 帮助 tabs are disabled placeholders.
- GitLab is not supported yet.
- Custom label names from a modified Matt `triage-labels.md` mapping are not read by the
  adapter yet (the default five labels work). Existing mappings are never overwritten.
- The Issue board has no insights view; there is no timeline view or image evidence gallery
  yet. The detail shows PR review state and local records in text form.
- DSH new-session capability is required for quick buttons; without it they are disabled and
  the environment check reports a failure.
