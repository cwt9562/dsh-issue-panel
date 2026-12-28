import { describe, expect, it } from 'vitest'

import type { CommandRunner } from '../../core/command.ts'
import { readGithubItems } from './read.ts'

function issue(number: number, title: string, parent: number | null): unknown {
  return {
    number,
    title,
    body: `${title} 正文`,
    url: `https://github.com/cwt9562/demo/issues/${String(number)}`,
    state: 'OPEN',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
    closedAt: null,
    labels: { nodes: number === 1 ? [{ name: 'ready-for-agent' }, { name: 'bug' }] : [] },
    milestone: number === 1 ? { title: 'v1.0' } : null,
    author: { login: number === 1 ? 'alice' : 'bob' },
    assignees: { nodes: number === 1 ? [{ login: 'alice' }] : [] },
    parent:
      parent === null ? null : { number: parent, repository: { nameWithOwner: 'cwt9562/demo' } },
    issueDependenciesSummary: { blockedBy: number === 2 ? 1 : 0 },
  }
}

function payload(
  overrides: { readonly issueTotal?: number; readonly prTotal?: number } = {},
): unknown {
  return {
    data: {
      viewer: { login: 'alice' },
      repository: {
        nameWithOwner: 'cwt9562/demo',
        issues: {
          totalCount: overrides.issueTotal ?? 2,
          nodes: [issue(1, '修复登录', null), issue(2, '子票补测试', 1)],
        },
        pullRequests: {
          totalCount: overrides.prTotal ?? 1,
          nodes: [
            {
              number: 7,
              title: '修复登录 PR',
              url: 'https://github.com/cwt9562/demo/pull/7',
              state: 'OPEN',
              isDraft: false,
              headRefOid: 'abc123',
              headRefName: 'fix-login',
              baseRefName: 'main',
              mergedAt: null,
              additions: 12,
              deletions: 3,
              changedFiles: 2,
              reviewDecision: 'APPROVED',
              statusCheckRollup: { state: 'SUCCESS' },
              author: { login: 'alice' },
              closingIssuesReferences: { nodes: [{ number: 1 }] },
              reviews: {
                nodes: [
                  {
                    author: { login: 'bob' },
                    state: 'APPROVED',
                    commit: { oid: 'abc123' },
                    submittedAt: '2026-01-02T00:00:00Z',
                  },
                  {
                    author: { login: 'carol' },
                    state: 'DISMISSED',
                    commit: { oid: 'old' },
                    submittedAt: '2026-01-01T00:00:00Z',
                  },
                ],
              },
              reviewRequests: {
                nodes: [{ requestedReviewer: { login: 'dave' } }, { requestedReviewer: {} }],
              },
            },
          ],
        },
      },
    },
  }
}

function runner(response: unknown): {
  readonly calls: { readonly args: readonly string[]; readonly cwd: string | undefined }[]
  readonly run: CommandRunner
} {
  const calls: { readonly args: readonly string[]; readonly cwd: string | undefined }[] = []
  const run: CommandRunner = (_command, args, options) => {
    calls.push({ args, cwd: options?.cwd })
    if (args[0] === 'repo' && args[1] === 'view') {
      return Promise.resolve({
        stdout: JSON.stringify({ nameWithOwner: 'cwt9562/demo' }),
        stderr: '',
      })
    }
    if (args[0] === 'api' && args[1] === 'graphql') {
      return Promise.resolve({ stdout: JSON.stringify(response), stderr: '' })
    }
    return Promise.reject(new Error(`unexpected gh call: ${args.join(' ')}`))
  }
  return { calls, run }
}

describe('readGithubItems', () => {
  it('把 GraphQL 的 issue、父子、阻塞、PR、评审和检查映射为统一模型', async () => {
    const { calls, run } = runner(payload())
    const result = await readGithubItems(run, '/repo')

    expect(result.repo).toBe('cwt9562/demo')
    expect(result.viewer).toBe('alice')
    expect(result.warnings).toEqual([])
    expect(calls).toHaveLength(2)
    expect(calls[0]?.cwd).toBe('/repo')
    expect(calls[1]?.args).toEqual(
      expect.arrayContaining([
        'api',
        'graphql',
        '-F',
        'owner=cwt9562',
        '-F',
        'name=demo',
        '-F',
        'limit=100',
      ]),
    )

    expect(result.items).toHaveLength(2)
    expect(result.items[0]).toMatchObject({
      key: 'github:1',
      ref: '#1',
      number: 1,
      title: '修复登录',
      state: 'open',
      labels: ['ready-for-agent', 'bug'],
      milestone: 'v1.0',
      author: 'alice',
      assignees: ['alice'],
      parent: null,
      children: [],
      blockedCount: 0,
      source: 'github',
      localStatus: null,
      records: [],
    })
    expect(result.items[1]).toMatchObject({
      key: 'github:2',
      parent: 'github:1',
      blockedCount: 1,
      assignees: [],
    })

    expect(result.items[0]?.prs).toHaveLength(1)
    expect(result.items[0]?.prs[0]).toMatchObject({
      number: 7,
      title: '修复登录 PR',
      state: 'open',
      isDraft: false,
      headSha: 'abc123',
      headRefName: 'fix-login',
      baseRefName: 'main',
      author: 'alice',
      mergedAt: null,
      requestedReviewers: ['dave'],
      closingIssues: [1],
      additions: 12,
      deletions: 3,
      changedFiles: 2,
      checks: 'SUCCESS',
      reviewDecision: 'APPROVED',
    })
    expect(result.items[0]?.prs[0]?.reviews).toEqual([
      {
        login: 'bob',
        state: 'approved',
        commitSha: 'abc123',
        submittedAt: '2026-01-02T00:00:00Z',
      },
      {
        login: 'carol',
        state: 'dismissed',
        commitSha: 'old',
        submittedAt: '2026-01-01T00:00:00Z',
      },
    ])
  })

  it('列表截断时给出警告，保留已读取的节点', async () => {
    const { run } = runner(payload({ issueTotal: 5, prTotal: 3 }))
    const result = await readGithubItems(run, '/repo')

    expect(result.items).toHaveLength(2)
    expect(result.warnings).toEqual([
      '只加载了最近更新的 2 张工单（共 5 张）',
      '只加载了最近更新的 1 个 PR（共 3 个）',
    ])
  })

  it('GraphQL errors 会让读取失败，而不是返回空看板', async () => {
    const { run } = runner({ errors: [{ message: 'Boom' }], data: null })
    await expect(readGithubItems(run, '/repo')).rejects.toThrow('GitHub GraphQL 返回错误：Boom')
  })
})
