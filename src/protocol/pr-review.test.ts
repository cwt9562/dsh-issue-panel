import { describe, expect, it } from 'vitest'

import { evaluatePr } from './pr-review.ts'
import type { PullRequestInfo, ReviewInfo } from './workflow.ts'

function pull(overrides: Partial<PullRequestInfo> = {}): PullRequestInfo {
  return {
    number: 1,
    title: 'PR',
    url: 'https://example.test/pr/1',
    state: 'open',
    isDraft: false,
    headSha: 'head',
    headRefName: 'feat',
    baseRefName: 'main',
    author: 'alice',
    mergedAt: null,
    requestedReviewers: [],
    reviews: [],
    closingIssues: [],
    additions: 0,
    deletions: 0,
    changedFiles: 0,
    checks: null,
    reviewDecision: null,
    ...overrides,
  }
}

function review(
  login: string,
  state: ReviewInfo['state'],
  commitSha = 'head',
  submittedAt = '2026-01-01T00:00:00Z',
): ReviewInfo {
  return { login, state, commitSha, submittedAt }
}

describe('evaluatePr', () => {
  it('没有评审时既不通过也不打回', () => {
    expect(evaluatePr(pull())).toEqual({
      approvedAtHead: false,
      approvers: [],
      changesRequested: false,
    })
  })

  it('当前 head 的批准算通过，并列出批准人', () => {
    const pr = pull({ reviews: [review('bob', 'approved'), review('carol', 'approved')] })
    expect(evaluatePr(pr)).toEqual({
      approvedAtHead: true,
      approvers: ['bob', 'carol'],
      changesRequested: false,
    })
  })

  it('批准必须绑定当前 head，后推 commit 会让旧批准失效', () => {
    const pr = pull({ reviews: [review('bob', 'approved', 'old')] })
    expect(evaluatePr(pr)).toEqual({
      approvedAtHead: false,
      approvers: [],
      changesRequested: false,
    })
  })

  it('PR 作者自己的批准不算数', () => {
    const pr = pull({ reviews: [review('alice', 'approved')] })
    expect(evaluatePr(pr).approvedAtHead).toBe(false)
    expect(evaluatePr(pr).approvers).toEqual([])
  })

  it('CHANGES_REQUESTED 优先于批准', () => {
    const pr = pull({
      reviews: [review('bob', 'approved'), review('carol', 'changes-requested')],
    })
    expect(evaluatePr(pr)).toEqual({
      approvedAtHead: false,
      approvers: ['bob'],
      changesRequested: true,
    })
  })

  it('同一评审人后一次状态覆盖前一次', () => {
    const approvedThenCommented = pull({
      reviews: [
        review('bob', 'approved', 'head', '2026-01-01T00:00:00Z'),
        review('bob', 'commented', 'head', '2026-01-02T00:00:00Z'),
        review('bob', 'approved', 'head', '2026-01-03T00:00:00Z'),
      ],
    })
    expect(evaluatePr(approvedThenCommented).approvers).toEqual(['bob'])

    const approvedThenDismissed = pull({
      reviews: [
        review('bob', 'approved', 'head', '2026-01-01T00:00:00Z'),
        review('bob', 'dismissed', 'head', '2026-01-02T00:00:00Z'),
      ],
    })
    expect(evaluatePr(approvedThenDismissed)).toEqual({
      approvedAtHead: false,
      approvers: [],
      changesRequested: false,
    })
  })

  it('DISMISSED 会清掉同一评审人的旧批准', () => {
    const pr = pull({
      reviews: [
        review('bob', 'approved', 'head', '2026-01-01T00:00:00Z'),
        review('bob', 'dismissed', 'old', '2026-01-02T00:00:00Z'),
      ],
    })
    expect(evaluatePr(pr).approvedAtHead).toBe(false)
  })

  it('同一评审人先打回后重新批准，则解除打回', () => {
    const pr = pull({
      reviews: [
        review('bob', 'changes-requested', 'head', '2026-01-01T00:00:00Z'),
        review('bob', 'approved', 'head', '2026-01-02T00:00:00Z'),
      ],
    })
    expect(evaluatePr(pr)).toEqual({
      approvedAtHead: true,
      approvers: ['bob'],
      changesRequested: false,
    })
  })

  it('普通评论和其他状态不覆盖已有批准', () => {
    const pr = pull({
      reviews: [
        review('bob', 'approved', 'head', '2026-01-01T00:00:00Z'),
        review('bob', 'other', 'head', '2026-01-02T00:00:00Z'),
        review('carol', 'commented', 'head', '2026-01-03T00:00:00Z'),
      ],
    })
    expect(evaluatePr(pr).approvers).toEqual(['bob'])
  })
})
