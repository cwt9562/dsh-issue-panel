# 0004 — Persistent read-only snapshot cache with a 1-hour TTL

- Date: 2026-12-30
- Status: Accepted
- Supersedes part of [ADR 0003](0003-dsh-issue-panel-rewrite.md)

## Context

Every panel open, remount, or manual refresh used to read the full remote ticket state: GitHub ran `gh repo view` plus a GraphQL query covering issues, PRs, reviews and checks; Gitea paged issues/PRs and fetched dependencies and PR details for open items. Reopening the panel or restarting the host repeated that work. The ticket system must remain the single source of truth, and writes must never be validated against stale data.

## Decision

- The host keeps the latest successful snapshot per workspace as a read-through cache. It uses DSH's `storageDomain` user-level storage with schema validation and per-record layout (`backup-and-skip` for malformed records); if `storageDomain` is unavailable or persistence fails, it falls back to in-memory caching.
- TTL is 1 hour from the real remote read time (`fetchedAt`). A plain load inside the TTL returns the cached snapshot with `fromCache: true` and makes no remote call. Manual refresh always forces a remote read.
- If a forced or expired refresh fails and a matching snapshot exists, return that snapshot with `fromCache: true` and append a warning containing the failure and original read time; do not overwrite the cache. A first load with no cache still fails.
- Cached records store normalized ticket data and metadata only, never derived stages, child links or `needsMe`. Reading a record re-derives them with current code. The record carries a schema version and a fingerprint of the workspace tracker declaration; incompatible, corrupt or stale-backend records are discarded and re-read. Keep at most 50 workspaces, evicting the least recently updated.
- Writes always bypass the cache: the host reads fresh live state before validating the write and again after a successful write. The client also forces a live snapshot before opening a write confirmation dialog and refuses to open it if that read falls back to cache. A validation failure refreshes the panel. If the post-write read fails, the write is still reported as successful with a warning and the cache is invalidated.
- Local Markdown is never cached. This ADR introduced no background polling or auto-refresh; switching repository or viewer identity within the TTL relies on the TTL, manual refresh, and write-time refresh. [ADR 0005](0005-list-auto-refresh.md) later adds list-only auto-refresh.

## Consequences

- Issue bodies and PR metadata are persisted in DSH's user-level storage (outside the workspace repository).
- External changes made by agents or other people can lag by up to 1 hour on passive reads (or up to 60 seconds while the issue list is auto-refreshing under ADR 0005); manual refresh and every write intent fetch live data first.
- `fetchedAt` and the existing relative update time keep reflecting the real remote read; normal cache hits add no extra badge.
- ADR 0003's "do not persist snapshots / each open reads current facts" policy is superseded for the read-through cache; its ban on private workflow state and its write-safety rules still hold.

## Update — list auto-refresh

[ADR 0005](0005-list-auto-refresh.md) adds a list-only, 60-second forced refresh while the issue list is visible, pausing on hidden pages, other tabs and issue detail. The cache TTL, fallback warning and write-safety rules above remain unchanged.
