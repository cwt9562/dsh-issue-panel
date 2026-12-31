# 0005 — List-only auto-refresh with forced live reads

- Date: 2026-12-31
- Status: Accepted
- Supersedes the no-background-auto-refresh clause of [ADR 0004](0004-persisted-snapshot-cache.md)

## Context

ADR 0004 introduced a read-through snapshot cache with a 1-hour TTL and explicitly left background polling and auto-refresh out of scope. A list left open on screen therefore did not show changes made by other people or agents until the user pressed **刷新** or the cache expired. Ordinary reads cannot solve this: inside the TTL they return the cached snapshot without contacting the tracker.

## Decision

- The client auto-refreshes only while the issue list is visible: a workspace is selected, the Issue top tab is active, no issue detail is open, and `document.visibilityState` is visible.
- While the list is visible, the client forces a live `snapshot.get` with `force: true` every 60 seconds. The interval is a fixed client constant; no setting, toggle, environment variable or new RPC is added. The host cache, its TTL and write-safety rules stay unchanged.
- Initial mount and workspace changes keep the existing ordinary load without forcing. The first time the visible-list condition is met does not force an extra read; returning to the visible list from a hidden page, another top tab or issue detail forces one live read immediately and restarts the 60-second schedule.
- While the Issue list view is selected for a workspace, the client keeps a `visibilitychange` listener so returning from a hidden page can trigger an immediate refresh. Entering issue detail, switching to another top tab, losing or changing the workspace, or unmounting clears the timer and removes that listener; hiding the page while the list view remains selected clears the timer but keeps the listener. At most one snapshot read may be in flight: timer ticks during an in-flight read are skipped rather than queued, and the manual refresh button remains disabled while loading.
- Auto-refresh reuses the current loading, error and warning states. The refresh button shows **刷新中…** while a refresh is in flight; failures keep the current list and existing warning or error, and the next 60-second cycle retries. Search, filters, collapsed tree state and scroll position are not reset.
- The same rule applies to GitHub, Gitea and local Markdown. Local files are re-read on each forced refresh and are never cached.

## Consequences

- External tracker changes appear within about 60 seconds while the issue list stays visible, at the cost of up to 60 full remote snapshots per hour per visible list; this call volume and the visible busy state each minute were accepted for this scope.
- Issue detail, hidden pages and other top tabs do not auto-refresh; returning to the list refreshes immediately. Detail auto-refresh remains future work.
- Failed refreshes do not stop later attempts and have no backoff. The existing 1-hour cache fallback warning remains what users see when a forced remote read fails.
- ADR 0004's cache rules remain in force except for its statement that no background auto-refresh exists.
