import {
  CHAT_ACTION,
  FLOW,
  type IssueView,
  type PullRequestInfo,
  type ReviewInfo,
  type Stage,
  type StageInfo,
  type WorkflowSnapshot,
} from '../protocol/workflow.ts'

const PRIMARY: Partial<Record<Stage, string>> = {
  'needs-triage': FLOW.triageGrill,
  'needs-info': FLOW.triageGrill,
  ready: FLOW.impl,
  'in-progress': FLOW.impl,
  'awaiting-acceptance': FLOW.verify,
  closing: FLOW.close,
}

export function makeDerived(stage: Stage, overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    stage,
    primarySkill: PRIMARY[stage] ?? CHAT_ACTION,
    skillOptions: [],
    disabledSkills: [],
    reasons: [],
    blocked: false,
    rejected: false,
    ...overrides,
  }
}

const BASE: IssueView = {
  key: 'github:42',
  ref: '#42',
  number: 42,
  title: '演示工单',
  url: 'https://example.test/issues/42',
  body: '',
  state: 'open',
  labels: [],
  milestone: null,
  author: 'alice',
  assignees: [],
  parent: null,
  children: [],
  blockedCount: 0,
  createdAt: null,
  updatedAt: null,
  closedAt: null,
  source: 'github',
  localStatus: null,
  records: [],
  prs: [],
  derived: makeDerived('ready', { skillOptions: [FLOW.impl, FLOW.toSpec] }),
  childClosed: 0,
  childTotal: 0,
  needsMe: false,
}

export function githubIssue(overrides: Partial<IssueView> = {}): IssueView {
  return { ...BASE, ...overrides }
}

export function localIssue(derived: StageInfo, overrides: Partial<IssueView> = {}): IssueView {
  return {
    ...BASE,
    key: 'local:.scratch/demo/issues/01-a.md',
    ref: '#01',
    number: 1,
    title: '本地演示',
    url: null,
    source: 'local',
    localStatus: 'ready-for-agent',
    author: null,
    derived,
    ...overrides,
  }
}

export function pull(overrides: Partial<PullRequestInfo> = {}): PullRequestInfo {
  return {
    number: 7,
    title: '修复登录',
    url: 'https://example.test/pull/7',
    state: 'open',
    isDraft: false,
    headSha: 'head-sha',
    headRefName: 'fix-login',
    baseRefName: 'main',
    author: 'alice',
    mergedAt: null,
    requestedReviewers: [],
    reviews: [],
    closingIssues: [42],
    additions: 10,
    deletions: 2,
    changedFiles: 2,
    checks: 'SUCCESS',
    reviewDecision: null,
    ...overrides,
  }
}

export function review(
  login: string,
  state: ReviewInfo['state'],
  commitSha = 'head-sha',
): ReviewInfo {
  return { login, state, commitSha, submittedAt: '2026-01-01T00:00:00Z' }
}

export function panelSnapshot(
  items: readonly IssueView[],
  overrides: Partial<WorkflowSnapshot> = {},
): WorkflowSnapshot {
  return {
    workspaceRoot: '/work/demo',
    backend: 'github',
    repo: 'owner/repo',
    viewer: 'alice',
    items,
    fetchedAt: Date.UTC(2026, 0, 1),
    warnings: [],
    fromCache: false,
    ...overrides,
  }
}
