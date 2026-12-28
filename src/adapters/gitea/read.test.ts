import { describe, expect, it } from 'vitest'

import { buildIssueViews, withLinkedChildren } from '../../core/stage.ts'
import type { GiteaConnection } from './connection.ts'
import type { GiteaFetch } from './http.ts'
import {
  parseBlockedByNumbers,
  parseClosingIssueNumbers,
  parseParentNumber,
  readGiteaItems,
} from './read.ts'

const connection: GiteaConnection = {
  webBase: 'https://gitea.example',
  apiBase: 'https://gitea.example/api/v1',
  owner: 'owner',
  name: 'repo',
  token: 'test-token',
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function reviewLogin(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value !== null && 'login' in value) {
    return typeof value.login === 'string' ? value.login : ''
  }
  return ''
}

function issue(
  number: number,
  title: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    number,
    title,
    body: '',
    state: 'open',
    labels: [],
    user: 'alice',
    assignees: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    closed_at: null,
    html_url: `https://gitea.example/owner/repo/issues/${String(number)}`,
    pull_request: null,
    ...extra,
  }
}

const parent = issue(1, '总票', { labels: [{ name: 'ready-for-agent' }] })
const blocked = issue(2, '被阻塞的子票', {
  body: 'Part of #1\nBlocked by: 99',
  labels: [{ name: 'ready-for-agent' }],
})
const withPr = issue(3, '有 PR 的子票', {
  labels: [{ name: 'ready-for-agent' }],
  milestone: { title: '平台 2026' },
})
const closed = issue(4, '已关闭的票', {
  state: 'closed',
  closed_at: '2026-01-02T00:00:00Z',
})

const pulls = [
  {
    number: 7,
    title: '修复 #3',
    body: 'Closes #3',
    state: 'open',
    merged: false,
    draft: false,
    user: 'bob',
    html_url: 'https://gitea.example/owner/repo/pulls/7',
    head: { sha: 'headsha', ref: 'feature', label: 'feature' },
    base: { sha: 'basesha', ref: 'main', label: 'main' },
    requested_reviewers: [{ login: 'carol' }],
  },
]

const detail = {
  ...pulls[0],
  user: { login: 'bob' },
  additions: 10,
  deletions: 2,
  changed_files: 3,
  merged_at: null,
}

const reviews = [
  {
    state: 'REQUEST_CHANGES',
    user: { login: 'erin' },
    commit_id: 'oldsha',
    submitted_at: '2026-01-01T00:00:00Z',
  },
  {
    state: 'APPROVED',
    user: { login: 'erin' },
    commit_id: 'headsha',
    submitted_at: '2026-01-02T00:00:00Z',
  },
  {
    state: 'APPROVED',
    user: { login: 'dave' },
    commit_id: 'headsha',
    submitted_at: '2026-01-02T00:01:00Z',
  },
  { state: 'COMMENT', user: 'frank', commit_id: 'headsha', submitted_at: '2026-01-02T00:02:00Z' },
  {
    state: 'DISMISSED',
    user: { login: 'gina' },
    commit_id: 'headsha',
    submitted_at: '2026-01-02T00:03:00Z',
  },
  { state: 'PENDING', user: 'henry', commit_id: 'headsha', submitted_at: '2026-01-02T00:04:00Z' },
]

const routes: Record<string, unknown> = {
  '/api/v1/user': { login: 'alice' },
  '/api/v1/repos/owner/repo/issues': [parent, blocked, withPr, closed],
  '/api/v1/repos/owner/repo/pulls': pulls,
  '/api/v1/repos/owner/repo/issues/1/dependencies': [],
  '/api/v1/repos/owner/repo/issues/2/dependencies': [parent],
  '/api/v1/repos/owner/repo/issues/3/dependencies': [],
  '/api/v1/repos/owner/repo/pulls/7': detail,
  '/api/v1/repos/owner/repo/pulls/7/reviews': reviews,
  '/api/v1/repos/owner/repo/commits/headsha/status': { state: 'success' },
}

describe('readGiteaItems', () => {
  it('把 Gitea issue、父子、依赖、PR、评审与检查映射成统一快照', async () => {
    const requests: string[] = []
    const fetchImpl: GiteaFetch = (input, init) => {
      const url = new URL(input)
      requests.push(url.toString())
      expect(new Headers(init?.headers).get('authorization')).toBe('token test-token')
      expect(init?.method).toBe('GET')
      const data = routes[url.pathname]
      return Promise.resolve(data === undefined ? json({ message: 'not found' }, 404) : json(data))
    }

    const result = await readGiteaItems(connection, fetchImpl)
    expect(result).toMatchObject({ repo: 'owner/repo', viewer: 'alice', warnings: [] })
    expect(result.items.map((item) => item.ref)).toEqual(['#1', '#2', '#3', '#4'])

    const views = buildIssueViews(withLinkedChildren(result.items), 'alice')
    const byRef = (ref: string) => views.find((item) => item.ref === ref)

    expect(byRef('#1')).toMatchObject({
      source: 'gitea',
      childTotal: 1,
      derived: { stage: 'umbrella' },
    })
    expect(byRef('#2')).toMatchObject({
      parent: 'gitea:1',
      blockedCount: 1,
      derived: { stage: 'ready', blocked: true, primarySkill: 'chat' },
    })
    expect(byRef('#4')).toMatchObject({ state: 'closed', derived: { stage: 'closed' } })

    const closing = byRef('#3')
    expect(closing).toMatchObject({
      derived: { stage: 'closing' },
      childTotal: 0,
      milestone: '平台 2026',
    })
    expect(closing?.prs).toEqual([
      {
        number: 7,
        title: '修复 #3',
        url: 'https://gitea.example/owner/repo/pulls/7',
        state: 'open',
        isDraft: false,
        headSha: 'headsha',
        headRefName: 'feature',
        baseRefName: 'main',
        author: 'bob',
        mergedAt: null,
        requestedReviewers: ['carol'],
        reviews: reviews.map((review) => ({
          login: reviewLogin(review.user),
          state: {
            REQUEST_CHANGES: 'changes-requested',
            APPROVED: 'approved',
            COMMENT: 'commented',
            DISMISSED: 'dismissed',
            PENDING: 'other',
          }[review.state],
          commitSha: review.commit_id,
          submittedAt: review.submitted_at,
        })),
        closingIssues: [3],
        additions: 10,
        deletions: 2,
        changedFiles: 3,
        checks: 'SUCCESS',
        reviewDecision: null,
      },
    ])

    expect(requests.some((request) => request.includes('/issues/4/dependencies'))).toBe(false)
    const issueList = requests.find((request) => {
      const url = new URL(request)
      return url.pathname.endsWith('/issues') && url.searchParams.get('type') === 'issues'
    })
    expect(issueList).toBeDefined()
    expect(new URL(issueList ?? '').searchParams.get('state')).toBe('all')
    expect(new URL(issueList ?? '').searchParams.get('limit')).toBe('50')
  })

  it('依赖接口失败时按正文 Blocked by 回退并给出警告', async () => {
    const fallbackRoutes = { ...routes }
    delete fallbackRoutes['/api/v1/repos/owner/repo/issues/2/dependencies']
    fallbackRoutes['/api/v1/repos/owner/repo/issues/2/dependencies'] = null
    const fetchImpl: GiteaFetch = (input) => {
      const url = new URL(input)
      if (url.pathname === '/api/v1/repos/owner/repo/issues/2/dependencies') {
        return Promise.resolve(new Response('not found', { status: 404 }))
      }
      const data = fallbackRoutes[url.pathname]
      return Promise.resolve(data === undefined ? json({ message: 'not found' }, 404) : json(data))
    }

    const result = await readGiteaItems(connection, fetchImpl)
    const blockedItem = result.items.find((item) => item.ref === '#2')
    expect(blockedItem?.blockedCount).toBe(1)
    expect(result.warnings.join('')).toContain('Blocked by')
  })

  it('PR 正文解析关闭引用并去重，只保留同仓库已有 issue 的 PR', () => {
    expect(parseClosingIssueNumbers('Closes #3\nfixes #4, resolves: #3')).toEqual([3, 4])
    expect(parseParentNumber('\n Part of #12 \n正文')).toBe(12)
    expect(parseParentNumber('Part of #12 后面还有字')).toBeNull()
    expect(parseBlockedByNumbers('Blocked by: 2, x, 5, 2')).toEqual([2, 5])
  })
})
