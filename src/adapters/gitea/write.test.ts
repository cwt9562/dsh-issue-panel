import { beforeEach, describe, expect, it } from 'vitest'

import type { GiteaConnection } from './connection.ts'
import type { GiteaFetch } from './http.ts'
import { applyGiteaAction } from './write.ts'

const connection: GiteaConnection = {
  webBase: 'https://gitea.example',
  apiBase: 'https://gitea.example/api/v1',
  owner: 'owner',
  name: 'repo',
  token: 'test-token',
}

interface Captured {
  readonly method: string
  readonly path: string
  readonly body: unknown
}

let captured: Captured[] = []

beforeEach(() => {
  captured = []
})

function json(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function recordingFetch(
  repoData: Record<string, unknown> = { default_merge_style: 'rebase' },
): GiteaFetch {
  return (input, init) => {
    const url = new URL(input)
    const method = init?.method ?? 'GET'
    captured.push({
      method,
      path: url.pathname,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null,
    })
    if (method === 'GET' && url.pathname === '/api/v1/repos/owner/repo') {
      return Promise.resolve(json(repoData))
    }
    return Promise.resolve(json({ ok: true }))
  }
}

const base = { issueNumber: 42, prNumber: 7, login: 'alice', body: null, headSha: 'headsha' }

describe('applyGiteaAction', () => {
  it('认领与指派调用 assignees API，使用传入的登录名', async () => {
    await applyGiteaAction(
      connection,
      { ...base, action: 'claim', prNumber: null },
      recordingFetch(),
    )
    await applyGiteaAction(
      connection,
      { ...base, action: 'assign', login: 'bob', prNumber: null },
      recordingFetch(),
    )
    expect(captured).toEqual([
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/issues/42/assignees',
        body: { assignees: ['alice'] },
      },
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/issues/42/assignees',
        body: { assignees: ['bob'] },
      },
    ])
  })

  it('请求评审调用 requested_reviewers API', async () => {
    await applyGiteaAction(
      connection,
      { ...base, action: 'request-review', login: 'bob' },
      recordingFetch(),
    )
    expect(captured).toEqual([
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/pulls/7/requested_reviewers',
        body: { reviewers: ['bob'] },
      },
    ])
  })

  it('验收通过绑定当前 head，不填备注时不发送 body', async () => {
    await applyGiteaAction(connection, { ...base, action: 'accept' }, recordingFetch())
    expect(captured).toEqual([
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/pulls/7/reviews',
        body: { event: 'APPROVED', commit_id: 'headsha' },
      },
    ])
  })

  it('打回必须给原因，提交 REQUEST_CHANGES 并绑定当前 head', async () => {
    const fetchImpl = recordingFetch()
    await expect(
      applyGiteaAction(connection, { ...base, action: 'reject', body: '   ' }, fetchImpl),
    ).rejects.toThrow('打回需要写明原因')
    expect(captured).toEqual([])

    await applyGiteaAction(
      connection,
      { ...base, action: 'reject', body: '  请补测试  ' },
      fetchImpl,
    )
    expect(captured).toEqual([
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/pulls/7/reviews',
        body: { event: 'REQUEST_CHANGES', commit_id: 'headsha', body: '请补测试' },
      },
    ])
  })

  it('合入先读仓库默认合并方式，再携带已验收的 head commit', async () => {
    await applyGiteaAction(connection, { ...base, action: 'merge' }, recordingFetch())
    expect(captured).toEqual([
      { method: 'GET', path: '/api/v1/repos/owner/repo', body: null },
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/pulls/7/merge',
        body: { do: 'rebase', head_commit_id: 'headsha' },
      },
    ])
  })

  it('仓库默认合并方式未知时回退 merge', async () => {
    await applyGiteaAction(
      connection,
      { ...base, action: 'merge' },
      recordingFetch({ default_merge_style: 'mystery' }),
    )
    expect(captured.at(-1)?.body).toEqual({ do: 'merge', head_commit_id: 'headsha' })
  })

  it('关票先发可选说明评论，再关闭 issue', async () => {
    await applyGiteaAction(
      connection,
      { ...base, action: 'close', prNumber: null, body: '  已验收  ' },
      recordingFetch(),
    )
    expect(captured).toEqual([
      {
        method: 'POST',
        path: '/api/v1/repos/owner/repo/issues/42/comments',
        body: { body: '已验收' },
      },
      {
        method: 'PATCH',
        path: '/api/v1/repos/owner/repo/issues/42',
        body: { state: 'closed' },
      },
    ])
  })

  it('缺少必需参数时在发请求前拒绝', async () => {
    const fetchImpl = recordingFetch()
    await expect(
      applyGiteaAction(
        connection,
        { ...base, action: 'assign', login: '  ', prNumber: null },
        fetchImpl,
      ),
    ).rejects.toThrow('缺少 Gitea 登录名')
    await expect(
      applyGiteaAction(
        connection,
        { ...base, action: 'assign', login: 'bad login', prNumber: null },
        fetchImpl,
      ),
    ).rejects.toThrow('Gitea 登录名格式不对')
    await expect(
      applyGiteaAction(connection, { ...base, action: 'accept', headSha: null }, fetchImpl),
    ).rejects.toThrow('缺少 PR head commit')
    await expect(
      applyGiteaAction(
        connection,
        { ...base, action: 'request-review', prNumber: null },
        fetchImpl,
      ),
    ).rejects.toThrow('缺少 PR 编号')
    expect(captured).toEqual([])
  })
})
