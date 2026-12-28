import { describe, expect, it } from 'vitest'

import type { CommandOptions, CommandRunner } from '../../core/command.ts'
import { runGithubAction, type GithubAction } from './write.ts'

interface Call {
  readonly command: string
  readonly args: readonly string[]
  readonly options: CommandOptions | undefined
}

function runner(): { readonly calls: Call[]; readonly run: CommandRunner } {
  const calls: Call[] = []
  const run: CommandRunner = (command, args, options) => {
    calls.push({ command, args, options })
    return Promise.resolve({ stdout: '', stderr: '' })
  }
  return { calls, run }
}

function action(overrides: Partial<GithubAction> = {}): GithubAction {
  return {
    action: 'claim',
    issueNumber: 42,
    prNumber: 7,
    login: 'bob',
    body: null,
    ...overrides,
  }
}

describe('runGithubAction', () => {
  it.each([
    ['claim', ['issue', 'edit', '42', '--add-assignee', '@me']],
    ['assign', ['issue', 'edit', '42', '--add-assignee', 'bob']],
    ['request-review', ['pr', 'edit', '7', '--add-reviewer', 'bob']],
    ['accept', ['pr', 'review', '7', '--approve']],
    ['merge', ['pr', 'merge', '7', '--merge']],
    ['close', ['issue', 'close', '42']],
  ] as const)('%s 写成真实的 gh 命令', async (name, args) => {
    const { calls, run } = runner()
    await runGithubAction(run, '/repo', action({ action: name }))

    expect(calls).toHaveLength(1)
    expect(calls[0]).toEqual({ command: 'gh', args, options: { cwd: '/repo' } })
  })

  it('accept / close 的可选正文分别变成 --body 与结票评论', async () => {
    const accepted = runner()
    await runGithubAction(accepted.run, '/repo', action({ action: 'accept', body: '  已复核  ' }))
    expect(accepted.calls[0]?.args).toEqual(['pr', 'review', '7', '--approve', '--body', '已复核'])

    const closed = runner()
    await runGithubAction(
      closed.run,
      '/repo',
      action({ action: 'close', body: '验收通过，结票。' }),
    )
    expect(closed.calls.map((call) => call.args)).toEqual([
      ['issue', 'comment', '42', '--body', '验收通过，结票。'],
      ['issue', 'close', '42'],
    ])
  })

  it('打回必须写原因并调用 --request-changes', async () => {
    const { calls, run } = runner()
    await runGithubAction(run, '/repo', action({ action: 'reject', body: ' 缺少证据 ' }))
    expect(calls[0]?.args).toEqual(['pr', 'review', '7', '--request-changes', '--body', '缺少证据'])

    await expect(
      runGithubAction(run, '/repo', action({ action: 'reject', body: '  ' })),
    ).rejects.toThrow('打回需要写明原因')
    expect(calls).toHaveLength(1)
  })

  it('登录名必须存在且格式合法', async () => {
    const { run } = runner()
    await expect(
      runGithubAction(run, '/repo', action({ action: 'assign', login: null })),
    ).rejects.toThrow('缺少 GitHub 登录名')
    await expect(
      runGithubAction(run, '/repo', action({ action: 'assign', login: 'bad login' })),
    ).rejects.toThrow('GitHub 登录名格式不对')
    await expect(
      runGithubAction(run, '/repo', action({ action: 'request-review', login: ' ' })),
    ).rejects.toThrow('缺少 GitHub 登录名')
  })

  it('缺少合法 issue/PR 编号时拒绝写操作', async () => {
    const { run } = runner()
    await expect(runGithubAction(run, '/repo', action({ issueNumber: null }))).rejects.toThrow(
      '缺少 issue 编号',
    )
    await expect(
      runGithubAction(run, '/repo', action({ action: 'merge', prNumber: 0 })),
    ).rejects.toThrow('缺少 PR 编号')
  })
})
