/** Gitea 写操作：全部经 REST 写入 assignee、review、merge 与 close 真实信号。 */
import type { GiteaConnection } from './connection.ts'
import { giteaRepoPath, giteaRequest, type GiteaFetch } from './http.ts'

export interface GiteaAction {
  readonly action: 'claim' | 'assign' | 'request-review' | 'accept' | 'reject' | 'merge' | 'close'
  readonly issueNumber: number | null
  readonly prNumber: number | null
  readonly login: string | null
  readonly body: string | null
  readonly headSha: string | null
}

/** 执行一次 Gitea 写操作。 */
export async function applyGiteaAction(
  connection: GiteaConnection,
  action: GiteaAction,
  fetchImpl: GiteaFetch = fetch,
): Promise<void> {
  const base = giteaRepoPath(connection)
  switch (action.action) {
    case 'claim':
    case 'assign':
      await setAssignee(connection, fetchImpl, base, action)
      return
    case 'request-review':
      await giteaRequest<unknown>(
        connection,
        fetchImpl,
        'POST',
        `${base}/pulls/${String(prNumber(action))}/requested_reviewers`,
        { reviewers: [requiredLogin(action)] },
      )
      return
    case 'accept':
      await submitReview(connection, fetchImpl, base, action, 'APPROVED')
      return
    case 'reject':
      await submitReview(connection, fetchImpl, base, action, 'REQUEST_CHANGES')
      return
    case 'merge':
      await mergePull(connection, fetchImpl, base, action)
      return
    case 'close':
      await closeIssue(connection, fetchImpl, base, action)
  }
}

async function setAssignee(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  base: string,
  action: GiteaAction,
): Promise<void> {
  const login = requiredLogin(action)
  await giteaRequest<unknown>(
    connection,
    fetchImpl,
    'POST',
    `${base}/issues/${String(issueNumber(action))}/assignees`,
    { assignees: [login] },
  )
}

async function submitReview(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  base: string,
  action: GiteaAction,
  event: 'APPROVED' | 'REQUEST_CHANGES',
): Promise<void> {
  const body = action.body?.trim() ?? ''
  if (event === 'REQUEST_CHANGES' && body.length === 0) throw new Error('打回需要写明原因')
  const payload: { readonly event: string; readonly commit_id: string; readonly body?: string } = {
    event,
    commit_id: requiredHeadSha(action),
  }
  if (body.length === 0) {
    await giteaRequest<unknown>(
      connection,
      fetchImpl,
      'POST',
      `${base}/pulls/${String(prNumber(action))}/reviews`,
      { event: payload.event, commit_id: payload.commit_id },
    )
    return
  }
  await giteaRequest<unknown>(
    connection,
    fetchImpl,
    'POST',
    `${base}/pulls/${String(prNumber(action))}/reviews`,
    { event: payload.event, commit_id: payload.commit_id, body },
  )
}

async function mergePull(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  base: string,
  action: GiteaAction,
): Promise<void> {
  const repo = await giteaRequest<{ readonly default_merge_style?: unknown }>(
    connection,
    fetchImpl,
    'GET',
    base,
  )
  const payload: { readonly do: GiteaMergeStyle; readonly head_commit_id: string } = {
    do: readMergeStyle(repo.default_merge_style),
    head_commit_id: requiredHeadSha(action),
  }
  await giteaRequest<unknown>(
    connection,
    fetchImpl,
    'POST',
    `${base}/pulls/${String(prNumber(action))}/merge`,
    payload,
  )
}

async function closeIssue(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  base: string,
  action: GiteaAction,
): Promise<void> {
  const issue = issueNumber(action)
  const body = action.body?.trim() ?? ''
  if (body.length > 0) {
    await giteaRequest<unknown>(
      connection,
      fetchImpl,
      'POST',
      `${base}/issues/${String(issue)}/comments`,
      {
        body,
      },
    )
  }
  await giteaRequest<unknown>(connection, fetchImpl, 'PATCH', `${base}/issues/${String(issue)}`, {
    state: 'closed',
  })
}

type GiteaMergeStyle = 'merge' | 'rebase' | 'rebase-merge' | 'squash' | 'fast-forward-only'

function readMergeStyle(value: unknown): GiteaMergeStyle {
  switch (value) {
    case 'rebase':
      return 'rebase'
    case 'rebase-merge':
      return 'rebase-merge'
    case 'squash':
      return 'squash'
    case 'fast-forward-only':
      return 'fast-forward-only'
    default:
      return 'merge'
  }
}

function issueNumber(action: GiteaAction): number {
  if (action.issueNumber === null || action.issueNumber <= 0) throw new Error('缺少 issue 编号')
  return action.issueNumber
}

function prNumber(action: GiteaAction): number {
  if (action.prNumber === null || action.prNumber <= 0) throw new Error('缺少 PR 编号')
  return action.prNumber
}

function requiredLogin(action: GiteaAction): string {
  const login = action.login?.trim() ?? ''
  if (login.length === 0) throw new Error('缺少 Gitea 登录名')
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(login)) throw new Error('Gitea 登录名格式不对')
  return login
}

function requiredHeadSha(action: GiteaAction): string {
  const headSha = action.headSha?.trim() ?? ''
  if (headSha.length === 0) throw new Error('缺少 PR head commit，不能完成这个操作')
  return headSha
}
