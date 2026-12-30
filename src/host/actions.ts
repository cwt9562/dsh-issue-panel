/** 面板直接写操作：先按当前快照校验阶段，再调用对应后端写入，最后返回新快照。 */
import { runGithubAction } from '../adapters/github/write.ts'
import { resolveGiteaConnection } from '../adapters/gitea/connection.ts'
import { applyGiteaAction } from '../adapters/gitea/write.ts'
import { appendLocalAcceptance, resolveLocalTicket } from '../adapters/local/write.ts'
import type { CommandRunner } from '../core/command.ts'
import { evaluatePr } from '../protocol/pr-review.ts'
import type { ActionRequest, IssueView, WorkflowSnapshot } from '../protocol/workflow.ts'
import type { SnapshotCacheService } from './snapshot-cache.ts'

export type ActionSnapshotSource = Pick<SnapshotCacheService, 'refreshLive' | 'invalidate'>

export async function runAction(
  run: CommandRunner,
  snapshots: ActionSnapshotSource,
  request: ActionRequest,
): Promise<WorkflowSnapshot> {
  const snapshot = await snapshots.refreshLive(request.workspaceRoot)
  const item = snapshot.items.find((entry) => entry.key === request.itemKey)
  if (item === undefined) throw new Error('找不到这张工单，可能已被删除或移动')

  if (item.source === 'local') {
    await runLocalAction(run, request, item)
  } else if (item.source === 'gitea') {
    await runGiteaAction(run, request, item, snapshot)
  } else {
    await runGitHubAction(run, request, item)
  }
  try {
    return await snapshots.refreshLive(request.workspaceRoot)
  } catch (error: unknown) {
    try {
      await snapshots.invalidate(request.workspaceRoot)
    } catch {
      // 取消失败不应把已成功的写操作报成失败。
    }
    return withWriteRefreshFailure(snapshot, error)
  }
}

function withWriteRefreshFailure(snapshot: WorkflowSnapshot, error: unknown): WorkflowSnapshot {
  const detail = error instanceof Error ? error.message : String(error)
  return {
    ...snapshot,
    fromCache: true,
    warnings: [...snapshot.warnings, `写操作已成功，但刷新最新快照失败：${detail}`],
  }
}

async function runLocalAction(
  run: CommandRunner,
  request: ActionRequest,
  item: IssueView,
): Promise<void> {
  if (request.action === 'accept' || request.action === 'reject') {
    if (item.derived.stage !== 'awaiting-acceptance') {
      throw new Error('本地工单只有在待验收时才能记录验收结论')
    }
    if (request.action === 'reject' && (request.body?.trim().length ?? 0) === 0) {
      throw new Error('打回需要写明原因')
    }
    const actor = await gitUserName(run, request.workspaceRoot)
    const input: {
      readonly at: string
      readonly verdict: 'accepted' | 'rejected'
      readonly by?: string
      readonly note?: string
    } = {
      at: new Date().toISOString(),
      verdict: request.action === 'accept' ? 'accepted' : 'rejected',
      ...((request.body?.trim().length ?? 0) > 0 ? { note: request.body?.trim() ?? '' } : {}),
      ...(actor === null ? {} : { by: actor }),
    }
    await appendLocalAcceptance(request.workspaceRoot, item.key, input)
    return
  }
  if (request.action === 'close') {
    if (item.derived.stage !== 'closing') {
      throw new Error('只有待结票的本地工单才能关票')
    }
    await resolveLocalTicket(request.workspaceRoot, item.key)
    return
  }
  throw new Error('本地单人模式不支持这个写操作')
}

async function runGiteaAction(
  run: CommandRunner,
  request: ActionRequest,
  item: IssueView,
  snapshot: WorkflowSnapshot,
): Promise<void> {
  const stage = item.derived.stage
  const number = item.number
  if (number === null) throw new Error('这张 Gitea 工单没有编号')

  if (request.action === 'claim' || request.action === 'assign') {
    await runGiteaAssignment(run, request, item, snapshot, number, request.action)
    return
  }

  const prNumber = request.prNumber
  if (prNumber === undefined) throw new Error('这个操作需要 PR 编号')
  const pr = item.prs.find((entry) => entry.number === prNumber)
  if (pr === undefined) throw new Error('找不到关联的 PR')
  if (request.action === 'request-review') {
    const login = trimmedOrNull(request.login)
    if (login === null) throw new Error('缺少 Gitea 登录名')
    if (stage !== 'awaiting-acceptance' || pr.state !== 'open') {
      throw new Error('只有待验收的开放 PR 才能请求评审')
    }
    await applyGiteaConnectionAction(run, request.workspaceRoot, {
      action: 'request-review',
      issueNumber: number,
      prNumber,
      login,
      body: null,
      headSha: null,
    })
    return
  }
  if (request.action === 'accept' || request.action === 'reject') {
    if (stage !== 'awaiting-acceptance' || pr.state !== 'open') {
      throw new Error('只有在待验收阶段才能对开放 PR 做验收')
    }
    const body = request.body?.trim() ?? ''
    if (request.action === 'reject' && body.length === 0) throw new Error('打回需要写明原因')
    await applyGiteaConnectionAction(run, request.workspaceRoot, {
      action: request.action,
      issueNumber: number,
      prNumber,
      login: null,
      body: body.length > 0 ? body : null,
      headSha: pr.headSha,
    })
    return
  }
  if (request.action === 'merge') {
    if (stage !== 'closing' || pr.state !== 'open' || !evaluatePr(pr).approvedAtHead) {
      throw new Error('只有当前 head 已验收的开放 PR 才能合入')
    }
    await applyGiteaConnectionAction(run, request.workspaceRoot, {
      action: 'merge',
      issueNumber: number,
      prNumber,
      login: null,
      body: null,
      headSha: pr.headSha,
    })
    return
  }
  if (stage !== 'closing') throw new Error('只有待结票的工单才能关票')
  if (item.prs.some((entry) => entry.state === 'open')) {
    throw new Error('还有未合入的 PR，先合入再关票')
  }
  await applyGiteaConnectionAction(run, request.workspaceRoot, {
    action: 'close',
    issueNumber: number,
    prNumber: null,
    login: null,
    body: request.body ?? null,
    headSha: null,
  })
}

async function runGiteaAssignment(
  run: CommandRunner,
  request: ActionRequest,
  item: IssueView,
  snapshot: WorkflowSnapshot,
  number: number,
  action: 'claim' | 'assign',
): Promise<void> {
  const stage = item.derived.stage
  if (stage !== 'ready' && stage !== 'in-progress') {
    throw new Error('只有待实现或实现中的工单才能认领/指派')
  }
  const login = action === 'claim' ? snapshot.viewer : trimmedOrNull(request.login)
  if (login === null) {
    throw new Error(
      action === 'claim' ? '无法识别当前 Gitea 登录用户，不能自动认领' : '缺少 Gitea 登录名',
    )
  }
  const connection = await resolveGiteaConnection(run, request.workspaceRoot)
  await applyGiteaAction(connection, {
    action,
    issueNumber: number,
    prNumber: null,
    login,
    body: null,
    headSha: null,
  })
}

async function applyGiteaConnectionAction(
  run: CommandRunner,
  workspaceRoot: string,
  action: Parameters<typeof applyGiteaAction>[1],
): Promise<void> {
  const connection = await resolveGiteaConnection(run, workspaceRoot)
  await applyGiteaAction(connection, action)
}

async function runGitHubAction(
  run: CommandRunner,
  request: ActionRequest,
  item: IssueView,
): Promise<void> {
  const stage = item.derived.stage
  const number = item.number
  if (number === null) throw new Error('这张 GitHub 工单没有编号')

  if (request.action === 'claim' || request.action === 'assign') {
    if (stage !== 'ready' && stage !== 'in-progress') {
      throw new Error('只有待实现或实现中的工单才能认领/指派')
    }
    await runGithubAction(run, request.workspaceRoot, {
      action: request.action,
      issueNumber: number,
      prNumber: null,
      login: trimmedOrNull(request.login),
      body: null,
    })
    return
  }

  const prNumber = request.prNumber
  if (prNumber === undefined) throw new Error('这个操作需要 PR 编号')
  const pr = item.prs.find((entry) => entry.number === prNumber)
  if (pr === undefined) throw new Error('找不到关联的 PR')

  if (request.action === 'request-review') {
    if (stage !== 'awaiting-acceptance' || pr.state !== 'open') {
      throw new Error('只有待验收的开放 PR 才能请求评审')
    }
    await runGithubAction(run, request.workspaceRoot, {
      action: 'request-review',
      issueNumber: number,
      prNumber,
      login: trimmedOrNull(request.login),
      body: null,
    })
    return
  }
  if (request.action === 'accept' || request.action === 'reject') {
    if (stage !== 'awaiting-acceptance' || pr.state !== 'open') {
      throw new Error('只有在待验收阶段才能对开放 PR 做验收')
    }
    await runGithubAction(run, request.workspaceRoot, {
      action: request.action,
      issueNumber: number,
      prNumber,
      login: null,
      body: request.body ?? null,
    })
    return
  }
  if (request.action === 'merge') {
    if (stage !== 'closing' || pr.state !== 'open' || !evaluatePr(pr).approvedAtHead) {
      throw new Error('只有当前 head 已验收的开放 PR 才能合入')
    }
    await runGithubAction(run, request.workspaceRoot, {
      action: 'merge',
      issueNumber: number,
      prNumber,
      login: null,
      body: null,
    })
    return
  }
  if (stage !== 'closing') throw new Error('只有待结票的工单才能关票')
  if (item.prs.some((entry) => entry.state === 'open')) {
    throw new Error('还有未合入的 PR，先合入再关票')
  }
  await runGithubAction(run, request.workspaceRoot, {
    action: 'close',
    issueNumber: number,
    prNumber: null,
    login: null,
    body: request.body ?? null,
  })
}

function trimmedOrNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

async function gitUserName(run: CommandRunner, workspaceRoot: string): Promise<string | null> {
  try {
    const output = await run('git', ['config', 'user.name'], { cwd: workspaceRoot })
    const name = output.stdout.trim()
    return name.length > 0 ? name : null
  } catch {
    return null
  }
}
