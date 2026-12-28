/** GitHub 写操作：全部通过 gh CLI 写真实信号（assignee、review、merge、close）。 */
import type { CommandRunner } from '../../core/command.ts'

export interface GithubAction {
  readonly action: 'claim' | 'assign' | 'request-review' | 'accept' | 'reject' | 'merge' | 'close'
  readonly issueNumber: number | null
  readonly prNumber: number | null
  readonly login: string | null
  readonly body: string | null
}

/** 执行一次 GitHub 写操作。 */
export async function runGithubAction(
  run: CommandRunner,
  workspaceRoot: string,
  action: GithubAction,
): Promise<void> {
  const cwd = { cwd: workspaceRoot }
  switch (action.action) {
    case 'claim':
      await run('gh', ['issue', 'edit', String(issueNumber(action)), '--add-assignee', '@me'], cwd)
      return
    case 'assign':
      await run(
        'gh',
        ['issue', 'edit', String(issueNumber(action)), '--add-assignee', requiredLogin(action)],
        cwd,
      )
      return
    case 'request-review':
      await run(
        'gh',
        ['pr', 'edit', String(prNumber(action)), '--add-reviewer', requiredLogin(action)],
        cwd,
      )
      return
    case 'accept': {
      const args = ['pr', 'review', String(prNumber(action)), '--approve']
      if (hasBody(action)) args.push('--body', action.body?.trim() ?? '')
      await run('gh', args, cwd)
      return
    }
    case 'reject': {
      const body = action.body?.trim() ?? ''
      if (body.length === 0) throw new Error('打回需要写明原因')
      await run(
        'gh',
        ['pr', 'review', String(prNumber(action)), '--request-changes', '--body', body],
        cwd,
      )
      return
    }
    case 'merge':
      await run('gh', ['pr', 'merge', String(prNumber(action)), '--merge'], cwd)
      return
    case 'close': {
      const issue = issueNumber(action)
      const body = action.body?.trim() ?? ''
      if (body.length > 0) await run('gh', ['issue', 'comment', String(issue), '--body', body], cwd)
      await run('gh', ['issue', 'close', String(issue)], cwd)
      return
    }
  }
}

function issueNumber(action: GithubAction): number {
  if (action.issueNumber === null || action.issueNumber <= 0) throw new Error('缺少 issue 编号')
  return action.issueNumber
}

function prNumber(action: GithubAction): number {
  if (action.prNumber === null || action.prNumber <= 0) throw new Error('缺少 PR 编号')
  return action.prNumber
}

function requiredLogin(action: GithubAction): string {
  const login = action.login?.trim() ?? ''
  if (login.length === 0) throw new Error('缺少 GitHub 登录名')
  if (!/^[A-Za-z0-9-]+$/.test(login)) throw new Error('GitHub 登录名格式不对')
  return login
}

function hasBody(action: GithubAction): boolean {
  return (action.body?.trim().length ?? 0) > 0
}
