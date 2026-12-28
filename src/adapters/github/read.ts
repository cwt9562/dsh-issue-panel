/**
 * GitHub 读取适配器。通过注入的 CommandRunner 调 gh CLI：
 * 先确认当前仓库，再用一条 GraphQL 查询拿 issue、标签、父子、阻塞、PR、review 与检查。
 */
import type { CommandRunner } from '../../core/command.ts'
import type { PullRequestInfo, ReviewInfo, ReviewState, WorkItem } from '../../protocol/workflow.ts'

const ISSUE_LIMIT = 100

export interface GithubReadResult {
  readonly repo: string
  readonly viewer: string | null
  readonly items: WorkItem[]
  readonly warnings: string[]
}

const QUERY = `query ($owner: String!, $name: String!, $limit: Int!) {
  viewer { login }
  repository(owner: $owner, name: $name) {
    nameWithOwner
    issues(first: $limit, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number
        title
        body
        url
        state
        createdAt
        updatedAt
        closedAt
        labels(first: 50) { nodes { name } }
        milestone { title }
        author { login }
        assignees(first: 10) { nodes { login } }
        parent { number repository { nameWithOwner } }
        issueDependenciesSummary { blockedBy }
      }
    }
    pullRequests(first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number
        title
        url
        state
        isDraft
        headRefOid
        headRefName
        baseRefName
        mergedAt
        additions
        deletions
        changedFiles
        reviewDecision
        statusCheckRollup { state }
        author { login }
        closingIssuesReferences(first: 20) { nodes { number } }
        reviews(first: 100) {
          nodes {
            author { login }
            state
            commit { oid }
            submittedAt
          }
        }
        reviewRequests(first: 20) {
          nodes {
            requestedReviewer {
              ... on User { login }
            }
          }
        }
      }
    }
  }
}`

/** 读取当前工作区对应 GitHub 仓库的工单快照。 */
export async function readGithubItems(
  run: CommandRunner,
  workspaceRoot: string,
): Promise<GithubReadResult> {
  const repo = await readRepository(run, workspaceRoot)
  const [owner, name] = splitRepo(repo)

  const output = await run(
    'gh',
    [
      'api',
      'graphql',
      '-F',
      `query=${QUERY}`,
      '-F',
      `owner=${owner}`,
      '-F',
      `name=${name}`,
      '-F',
      `limit=${String(ISSUE_LIMIT)}`,
    ],
    { cwd: workspaceRoot },
  )
  return parseResponse(output.stdout, { owner, name })
}

async function readRepository(run: CommandRunner, workspaceRoot: string): Promise<string> {
  const output = await run('gh', ['repo', 'view', '--json', 'nameWithOwner'], {
    cwd: workspaceRoot,
  })
  const parsed = recordValue(JSON.parse(output.stdout) as unknown)
  const repository = stringValue(parsed?.nameWithOwner)
  if (repository === null || !/^[^/]+\/[^/]+$/.test(repository)) {
    throw new Error('无法识别当前工作区的 GitHub 仓库')
  }
  return repository
}

function splitRepo(repo: string): readonly [string, string] {
  const parts = repo.split('/')
  const owner = parts[0]
  const name = parts[1]
  if (owner === undefined || name === undefined) throw new Error(`GitHub 仓库格式不对：${repo}`)
  return [owner, name]
}

function parseResponse(
  stdout: string,
  expected: { readonly owner: string; readonly name: string },
): GithubReadResult {
  const raw = recordValue(JSON.parse(stdout) as unknown)
  const errors = listValue(raw?.errors)
  if (errors.length > 0) throw new Error(`GitHub GraphQL 返回错误：${errorText(errors)}`)

  const data = recordValue(raw?.data)
  const repository = recordValue(data?.repository)
  const repo = stringValue(repository?.nameWithOwner) ?? `${expected.owner}/${expected.name}`
  const viewer = loginOf(recordValue(data?.viewer))
  const issueConnection = recordValue(repository?.issues)
  const prConnection = recordValue(repository?.pullRequests)
  const issueNodes = childNodes(issueConnection)
  const prNodes = childNodes(prConnection)
  const warnings: string[] = []

  const issues = issueNodes
    .map((node) => issueFromNode(node, expected))
    .filter((item): item is WorkItem => item !== undefined)
  const prs = prNodes
    .map((node) => pullRequestFromNode(node))
    .filter((pr): pr is PullRequestInfo => pr !== undefined)

  const issueTotal = numberValue(issueConnection?.totalCount)
  if (issueTotal !== null && issueTotal > issues.length) {
    warnings.push(
      `只加载了最近更新的 ${String(issues.length)} 张工单（共 ${String(issueTotal)} 张）`,
    )
  }
  const prTotal = numberValue(prConnection?.totalCount)
  if (prTotal !== null && prTotal > prs.length) {
    warnings.push(`只加载了最近更新的 ${String(prs.length)} 个 PR（共 ${String(prTotal)} 个）`)
  }

  const prsByIssue = new Map<number, PullRequestInfo[]>()
  for (const pr of prs) {
    for (const issueNumber of pr.closingIssues) {
      const list = prsByIssue.get(issueNumber)
      if (list === undefined) prsByIssue.set(issueNumber, [pr])
      else list.push(pr)
    }
  }
  const items = issues.map((item) => ({
    ...item,
    prs: item.number === null ? [] : (prsByIssue.get(item.number) ?? []),
  }))
  return { repo, viewer, items, warnings }
}

function issueFromNode(
  value: unknown,
  expected: { readonly owner: string; readonly name: string },
): WorkItem | undefined {
  const node = recordValue(value)
  const number = numberValue(node?.number)
  if (node === undefined || number === null) return undefined

  const parentRecord = recordValue(node.parent)
  const parentRepo = recordValue(parentRecord?.repository)
  const parentNumber = numberValue(parentRecord?.number)
  const parentRepoName = stringValue(parentRepo?.nameWithOwner)
  const parent =
    parentNumber !== null && parentRepoName === `${expected.owner}/${expected.name}`
      ? `github:${String(parentNumber)}`
      : null

  return {
    key: `github:${String(number)}`,
    ref: `#${String(number)}`,
    number,
    title: stringValue(node.title) ?? '',
    url: stringValue(node.url),
    body: stringValue(node.body) ?? '',
    state: stateValue(node.state) === 'CLOSED' ? 'closed' : 'open',
    labels: nodeLabels(node.labels),
    milestone: milestoneTitle(node.milestone),
    author: loginOf(recordValue(node.author)),
    assignees: nodeLogins(node.assignees),
    parent,
    children: [],
    blockedCount: Math.max(
      0,
      numberValue(recordValue(node.issueDependenciesSummary)?.blockedBy) ?? 0,
    ),
    createdAt: stringValue(node.createdAt),
    updatedAt: stringValue(node.updatedAt),
    closedAt: stringValue(node.closedAt),
    source: 'github',
    localStatus: null,
    records: [],
    prs: [],
  } satisfies WorkItem
}

function pullRequestFromNode(value: unknown): PullRequestInfo | undefined {
  const node = recordValue(value)
  const number = numberValue(node?.number)
  if (node === undefined || number === null) return undefined

  return {
    number,
    title: stringValue(node.title) ?? '',
    url: stringValue(node.url) ?? '',
    state: prStateValue(node.state),
    isDraft: node.isDraft === true,
    headSha: stringValue(node.headRefOid) ?? '',
    headRefName: stringValue(node.headRefName),
    baseRefName: stringValue(node.baseRefName),
    author: loginOf(recordValue(node.author)),
    mergedAt: stringValue(node.mergedAt),
    requestedReviewers: reviewRequests(node.reviewRequests),
    reviews: reviews(node.reviews),
    closingIssues: issueNumbers(node.closingIssuesReferences),
    additions: numberValue(node.additions) ?? 0,
    deletions: numberValue(node.deletions) ?? 0,
    changedFiles: numberValue(node.changedFiles) ?? 0,
    checks: stateValue(recordValue(node.statusCheckRollup)?.state),
    reviewDecision: stringValue(node.reviewDecision),
  }
}

function reviews(value: unknown): ReviewInfo[] {
  const result: ReviewInfo[] = []
  for (const raw of childNodes(value)) {
    const node = recordValue(raw)
    const login = loginOf(recordValue(node?.author))
    const comment = recordValue(node?.commit)
    if (node === undefined || login === null) continue
    result.push({
      login,
      state: reviewState(node.state),
      commitSha: stringValue(comment?.oid) ?? '',
      submittedAt: stringValue(node.submittedAt) ?? '',
    })
  }
  return result
}

function reviewRequests(value: unknown): string[] {
  const result: string[] = []
  for (const raw of childNodes(value)) {
    const node = recordValue(raw)
    const reviewer = recordValue(node?.requestedReviewer)
    const login = loginOf(reviewer)
    if (login !== null) result.push(login)
  }
  return result
}

function issueNumbers(value: unknown): number[] {
  const result: number[] = []
  for (const raw of childNodes(value)) {
    const number = numberValue(recordValue(raw)?.number)
    if (number !== null) result.push(number)
  }
  return result
}

function nodeLabels(value: unknown): string[] {
  const names: string[] = []
  for (const raw of childNodes(value)) {
    const name = stringValue(recordValue(raw)?.name)
    if (name !== null) names.push(name)
  }
  return names
}

function nodeLogins(value: unknown): string[] {
  const logins: string[] = []
  for (const raw of childNodes(value)) {
    const login = loginOf(recordValue(raw))
    if (login !== null) logins.push(login)
  }
  return logins
}

function milestoneTitle(value: unknown): string | null {
  const title = stringValue(recordValue(value)?.title)
  return title !== null && title.trim().length > 0 ? title : null
}

function loginOf(value: Record<string, unknown> | undefined): string | null {
  return stringValue(value?.login)
}

function reviewState(value: unknown): ReviewState {
  const state = stateValue(value)
  if (state === 'APPROVED') return 'approved'
  if (state === 'CHANGES_REQUESTED') return 'changes-requested'
  if (state === 'DISMISSED') return 'dismissed'
  if (state === 'COMMENTED') return 'commented'
  return 'other'
}

function prStateValue(value: unknown): PullRequestInfo['state'] {
  const state = stateValue(value)
  if (state === 'MERGED') return 'merged'
  if (state === 'CLOSED') return 'closed'
  return 'open'
}

function stateValue(value: unknown): string | null {
  return typeof value === 'string' ? value.toUpperCase() : null
}

function errorText(errors: readonly unknown[]): string {
  const messages: string[] = []
  for (const error of errors) {
    const message = stringValue(recordValue(error)?.message)
    if (message !== null) messages.push(message)
  }
  return messages.join('；') || '未知错误'
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : undefined
}

function listValue(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

function childNodes(value: unknown): readonly unknown[] {
  return listValue(recordValue(value)?.nodes)
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function numberValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
