/** 判定当前工作区的工单后端，并装载为带推导结果的快照。 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { readGithubItems } from '../adapters/github/read.ts'
import { resolveGiteaConnection } from '../adapters/gitea/connection.ts'
import { readGiteaItems } from '../adapters/gitea/read.ts'
import { readLocalItems } from '../adapters/local/read.ts'
import type { CommandRunner } from '../core/command.ts'
import { buildIssueViews, withLinkedChildren } from '../core/stage.ts'
import { ISSUE_TRACKER_DOC, type WorkflowSnapshot } from '../protocol/workflow.ts'

export type BackendKind = 'github' | 'gitea' | 'local' | 'unsupported'

export interface BackendDetection {
  readonly kind: BackendKind
  readonly declared: string | null
}

export async function detectBackend(
  run: CommandRunner,
  workspaceRoot: string,
): Promise<BackendDetection> {
  const doc = await readFile(join(workspaceRoot, ISSUE_TRACKER_DOC), 'utf8').catch(() => undefined)
  if (doc !== undefined) {
    const heading = /^#\s+(?:Issue tracker|工单后端)\s*[:：]\s*(.+)$/im.exec(doc)?.[1]?.trim()
    if (heading !== undefined && heading.length > 0) {
      if (/^(?:local|本地)/i.test(heading)) return { kind: 'local', declared: 'Local Markdown' }
      if (/^github/i.test(heading)) return { kind: 'github', declared: 'GitHub' }
      if (/^gitea/i.test(heading)) return { kind: 'gitea', declared: 'Gitea' }
      return { kind: 'unsupported', declared: heading }
    }
    if (/Local Markdown|本地 Markdown/i.test(doc))
      return { kind: 'local', declared: 'Local Markdown' }
    if (/\bGitea\b/i.test(doc)) return { kind: 'gitea', declared: 'Gitea' }
    if (/\bGitHub\b/i.test(doc)) return { kind: 'github', declared: 'GitHub' }
    const other = /\bGitLab\b/i.exec(doc)?.[0]
    if (other !== undefined) return { kind: 'unsupported', declared: other }
  }

  try {
    await run('gh', ['repo', 'view', '--json', 'nameWithOwner'], { cwd: workspaceRoot })
    return { kind: 'github', declared: 'GitHub' }
  } catch {
    return { kind: 'local', declared: 'Local Markdown' }
  }
}

export async function loadSnapshot(
  run: CommandRunner,
  workspaceRoot: string,
): Promise<WorkflowSnapshot> {
  const backend = await detectBackend(run, workspaceRoot)
  if (backend.kind === 'github') return loadGithub(run, workspaceRoot)
  if (backend.kind === 'gitea') return loadGitea(run, workspaceRoot)
  if (backend.kind === 'local') return loadLocal(workspaceRoot)
  throw new Error(
    `当前仓库的工单后端是“${backend.declared ?? '不支持的 tracker'}”，DIP 目前支持 GitHub、Gitea 与本地 Markdown。现有 docs/agents/issue-tracker.md 保持未修改。`,
  )
}

async function loadGithub(run: CommandRunner, workspaceRoot: string): Promise<WorkflowSnapshot> {
  const result = await readGithubItems(run, workspaceRoot)
  const items = withLinkedChildren(result.items)
  return {
    workspaceRoot,
    backend: 'github',
    repo: result.repo,
    viewer: result.viewer,
    items: buildIssueViews(items, result.viewer),
    fetchedAt: Date.now(),
    warnings: result.warnings,
    fromCache: false,
  }
}

async function loadGitea(run: CommandRunner, workspaceRoot: string): Promise<WorkflowSnapshot> {
  const connection = await resolveGiteaConnection(run, workspaceRoot)
  const result = await readGiteaItems(connection)
  const items = withLinkedChildren(result.items)
  return {
    workspaceRoot,
    backend: 'gitea',
    repo: result.repo,
    viewer: result.viewer,
    items: buildIssueViews(items, result.viewer),
    fetchedAt: Date.now(),
    warnings: result.warnings,
    fromCache: false,
  }
}

async function loadLocal(workspaceRoot: string): Promise<WorkflowSnapshot> {
  const result = await readLocalItems(workspaceRoot)
  const items = withLinkedChildren(result.items)
  return {
    workspaceRoot,
    backend: 'local',
    repo: null,
    viewer: null,
    items: buildIssueViews(items, null),
    fetchedAt: Date.now(),
    warnings: result.warnings,
    fromCache: false,
  }
}
