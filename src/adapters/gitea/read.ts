/**
 * Gitea 读取适配器：REST 分页读 issue 与 PR，再按关联关系补齐 PR 详情、评审、
 * 检查状态和开放 issue 的依赖。协议头里的原语（Part of / Blocked by）保留旧约定。
 */
import type { PullRequestInfo, ReviewInfo, ReviewState, WorkItem } from '../../protocol/workflow.ts'
import type { GiteaConnection } from './connection.ts'
import { giteaRepoPath, giteaRequest, type GiteaFetch } from './http.ts'

const PAGE_SIZE = 50
const MAX_PAGES = 20
const DETAIL_CONCURRENCY = 8

interface RawUser {
  readonly login?: unknown
}
interface RawLabel {
  readonly name?: unknown
}
interface RawMilestone {
  readonly title?: unknown
}
interface RawIssue {
  readonly number?: unknown
  readonly title?: unknown
  readonly body?: unknown
  readonly state?: unknown
  readonly labels?: readonly RawLabel[] | null
  readonly milestone?: RawMilestone | null
  readonly user?: unknown
  readonly assignees?: readonly RawUser[] | null
  readonly created_at?: unknown
  readonly updated_at?: unknown
  readonly closed_at?: unknown
  readonly html_url?: unknown
  readonly pull_request?: unknown
}
interface RawBranch {
  readonly sha?: unknown
  readonly label?: unknown
  readonly ref?: unknown
}
interface RawPull {
  readonly number?: unknown
  readonly title?: unknown
  readonly body?: unknown
  readonly html_url?: unknown
  readonly state?: unknown
  readonly merged?: unknown
  readonly merged_at?: unknown
  readonly draft?: unknown
  readonly user?: unknown
  readonly head?: RawBranch | null
  readonly base?: RawBranch | null
  readonly requested_reviewers?: readonly RawUser[] | null
  readonly additions?: unknown
  readonly deletions?: unknown
  readonly changed_files?: unknown
}
interface RawReview {
  readonly state?: unknown
  readonly user?: unknown
  readonly commit_id?: unknown
  readonly submitted_at?: unknown
  readonly dismissed?: unknown
  readonly stale?: unknown
}
interface RawStatus {
  readonly state?: unknown
}
interface RawRepo {
  readonly full_name?: unknown
}

export interface GiteaReadResult {
  readonly repo: string
  readonly viewer: string | null
  readonly items: WorkItem[]
  readonly warnings: string[]
}

/** 环境检查用：确认仓库可读并返回 full_name。 */
export async function probeGitea(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch = fetch,
): Promise<string> {
  const repo = await giteaRequest<RawRepo>(connection, fetchImpl, 'GET', giteaRepoPath(connection))
  return nonEmpty(repo.full_name) ?? `${connection.owner}/${connection.name}`
}

/** 读取当前仓库的 issue 与关联 PR 快照。 */
export async function readGiteaItems(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch = fetch,
): Promise<GiteaReadResult> {
  const base = giteaRepoPath(connection)
  const [issuesPage, pullsPage, viewer] = await Promise.all([
    readAllPages<RawIssue>(
      connection,
      fetchImpl,
      `${base}/issues`,
      {
        state: 'all',
        type: 'issues',
        sort: 'recentupdate',
      },
      (value) => value as RawIssue,
    ),
    readAllPages<RawPull>(
      connection,
      fetchImpl,
      `${base}/pulls`,
      { state: 'all' },
      (value) => value as RawPull,
    ),
    readViewer(connection, fetchImpl),
  ])
  const warnings: string[] = []
  if (issuesPage.truncated) {
    warnings.push(`Gitea issue 超过 ${String(MAX_PAGES * PAGE_SIZE)} 条，已截断。`)
  }
  if (pullsPage.truncated) {
    warnings.push(`Gitea PR 超过 ${String(MAX_PAGES * PAGE_SIZE)} 条，已截断。`)
  }

  const byNumber = new Map<number, RawIssue>()
  for (const raw of issuesPage.items) {
    if (raw.pull_request !== null && raw.pull_request !== undefined) continue
    const number = positiveNumber(raw.number)
    if (number !== null && !byNumber.has(number)) byNumber.set(number, raw)
  }

  const baseItems: WorkItem[] = []
  for (const [number, raw] of byNumber) baseItems.push(toWorkItem(number, raw, byNumber))
  const blocked = await readBlockedCounts(connection, fetchImpl, baseItems, warnings)
  const withBlocked = baseItems.map((item) =>
    item.state === 'open' && item.number !== null
      ? { ...item, blockedCount: blocked.get(item.number) ?? item.blockedCount }
      : item,
  )

  const rawPulls = pullsPage.items.filter((raw) =>
    parseClosingIssueNumbers(text(raw.body)).some((number) => byNumber.has(number)),
  )
  const pulls = await readPullRequests(connection, fetchImpl, rawPulls, warnings)
  const items = withBlocked.map((item) => {
    const linked = pulls.filter((pr) => pr.closingIssues.includes(item.number ?? -1))
    return linked.length === 0 ? item : { ...item, prs: linked }
  })
  return {
    repo: `${connection.owner}/${connection.name}`,
    viewer,
    items,
    warnings,
  }
}

function toWorkItem(
  number: number,
  raw: RawIssue,
  byNumber: ReadonlyMap<number, RawIssue>,
): WorkItem {
  const body = text(raw.body)
  const parent = parseParentNumber(body)
  const open = raw.state === 'open'
  return {
    key: `gitea:${String(number)}`,
    ref: `#${String(number)}`,
    number,
    title: nonEmpty(raw.title) ?? `#${String(number)}`,
    url: nullableString(raw.html_url),
    body,
    state: open ? 'open' : 'closed',
    labels: namesOf(raw.labels),
    milestone: nonEmpty(raw.milestone?.title),
    author: loginOf(raw.user),
    assignees: loginsOf(raw.assignees),
    parent: parent === null ? null : `gitea:${String(parent)}`,
    children: [],
    blockedCount: open ? countOpenBlockers(parseBlockedByNumbers(body), byNumber) : 0,
    createdAt: nullableString(raw.created_at),
    updatedAt: nullableString(raw.updated_at),
    closedAt: nullableString(raw.closed_at),
    source: 'gitea',
    localStatus: null,
    records: [],
    prs: [],
  }
}

async function readBlockedCounts(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  items: readonly WorkItem[],
  warnings: string[],
): Promise<Map<number, number>> {
  const counts = new Map<number, number>()
  let warned = false
  const openItems = items.filter((item) => item.state === 'open' && item.number !== null)
  await mapLimit(openItems, DETAIL_CONCURRENCY, async (item) => {
    if (item.number === null) return
    try {
      const page = await readAllPages<RawIssue>(
        connection,
        fetchImpl,
        `${giteaRepoPath(connection)}/issues/${String(item.number)}/dependencies`,
        {},
        (value) => value as RawIssue,
      )
      counts.set(item.number, page.items.filter((dep) => dep.state !== 'closed').length)
      if (page.truncated && !warned) {
        warnings.push('部分 Gitea issue 的依赖超过分页上限，阻塞数可能不完整。')
        warned = true
      }
    } catch {
      counts.set(item.number, item.blockedCount)
      if (!warned) {
        warnings.push('Gitea 依赖接口不可用，阻塞数按正文 Blocked by 行回退。')
        warned = true
      }
    }
  })
  return counts
}

async function readPullRequests(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  rawPulls: readonly RawPull[],
  warnings: string[],
): Promise<PullRequestInfo[]> {
  const pulls: PullRequestInfo[] = []
  await mapLimit(rawPulls, DETAIL_CONCURRENCY, async (raw) => {
    const number = positiveNumber(raw.number)
    if (number === null) return
    pulls.push(await readPullRequest(connection, fetchImpl, number, raw, warnings))
  })
  return pulls.sort((left, right) => left.number - right.number)
}

async function readPullRequest(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  number: number,
  raw: RawPull,
  warnings: string[],
): Promise<PullRequestInfo> {
  const base = `${giteaRepoPath(connection)}/pulls/${String(number)}`
  let detail = raw
  try {
    detail = await giteaRequest<RawPull>(connection, fetchImpl, 'GET', base)
  } catch (error) {
    warnings.push(`Gitea PR #${String(number)} 详情读取失败：${errorMessage(error)}`)
  }

  let reviews: ReviewInfo[] = []
  try {
    const rawReviews = await giteaRequest<RawReview[]>(
      connection,
      fetchImpl,
      'GET',
      `${base}/reviews`,
    )
    reviews = Array.isArray(rawReviews) ? rawReviews.flatMap(toReview) : []
  } catch (error) {
    warnings.push(`Gitea PR #${String(number)} 评审读取失败：${errorMessage(error)}`)
  }

  const headSha = nonEmpty(detail.head?.sha) ?? ''
  return toPullRequest(number, detail, reviews, await readChecks(connection, fetchImpl, headSha))
}

async function readChecks(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  headSha: string,
): Promise<string | null> {
  if (headSha.length === 0) return null
  try {
    const status = await giteaRequest<RawStatus>(
      connection,
      fetchImpl,
      'GET',
      `${giteaRepoPath(connection)}/commits/${encodeURIComponent(headSha)}/status`,
    )
    return nonEmpty(status.state)?.toUpperCase() ?? null
  } catch {
    return null
  }
}

function toPullRequest(
  number: number,
  raw: RawPull,
  reviews: readonly ReviewInfo[],
  checks: string | null,
): PullRequestInfo {
  const merged = raw.merged === true
  return {
    number,
    title: nonEmpty(raw.title) ?? `#${String(number)}`,
    url: nonEmpty(raw.html_url) ?? '',
    state: merged ? 'merged' : raw.state === 'closed' ? 'closed' : 'open',
    isDraft: raw.draft === true,
    headSha: nonEmpty(raw.head?.sha) ?? '',
    headRefName: nonEmpty(raw.head?.label) ?? nonEmpty(raw.head?.ref),
    baseRefName: nonEmpty(raw.base?.label) ?? nonEmpty(raw.base?.ref),
    author: loginOf(raw.user),
    mergedAt: nullableString(raw.merged_at),
    requestedReviewers: loginsOf(raw.requested_reviewers),
    reviews,
    closingIssues: parseClosingIssueNumbers(text(raw.body)),
    additions: nonNegativeNumber(raw.additions),
    deletions: nonNegativeNumber(raw.deletions),
    changedFiles: nonNegativeNumber(raw.changed_files),
    checks,
    reviewDecision: null,
  }
}

function toReview(raw: RawReview): ReviewInfo[] {
  const login = loginOf(raw.user)
  if (login === null) return []
  return [
    {
      login,
      state: reviewState(raw),
      commitSha: text(raw.commit_id),
      submittedAt: text(raw.submitted_at),
    },
  ]
}

function reviewState(raw: RawReview): ReviewState {
  if (raw.dismissed === true || raw.stale === true) return 'dismissed'
  if (raw.state === 'APPROVED') return 'approved'
  if (raw.state === 'REQUEST_CHANGES') return 'changes-requested'
  if (raw.state === 'COMMENT') return 'commented'
  if (raw.state === 'DISMISSED') return 'dismissed'
  return 'other'
}

async function readViewer(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
): Promise<string | null> {
  try {
    return loginOf(await giteaRequest<RawUser>(connection, fetchImpl, 'GET', '/user'))
  } catch {
    return null
  }
}

async function readAllPages<T>(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  path: string,
  params: Readonly<Record<string, string>>,
  readItem: (value: unknown) => T,
): Promise<{ readonly items: T[]; readonly truncated: boolean }> {
  const items: T[] = []
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const query = new URLSearchParams({
      ...params,
      page: String(page),
      limit: String(PAGE_SIZE),
    })
    const batch = await giteaRequest<unknown>(
      connection,
      fetchImpl,
      'GET',
      `${path}?${query.toString()}`,
    )
    if (!Array.isArray(batch)) throw new Error('Gitea 列表响应不是数组')
    const list: readonly unknown[] = batch
    const parsed = list.map((value) => readItem(value))
    items.push(...parsed)
    if (parsed.length < PAGE_SIZE) return { items, truncated: false }
  }
  return { items, truncated: true }
}

async function mapLimit<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next
      next += 1
      if (index >= items.length) return
      const item = items[index]
      if (item !== undefined) await worker(item)
    }
  })
  await Promise.all(runners)
}

/** PR 正文里 `Closes #N` 等关闭关键词的引用；去重并保持出现顺序。 */
export function parseClosingIssueNumbers(body: string): number[] {
  const numbers = new Set<number>()
  const pattern = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s*:?\s+#(\d+)\b/gi
  for (const match of body.matchAll(pattern)) {
    const number = positiveNumber(match[1] === undefined ? undefined : Number(match[1]))
    if (number !== null) numbers.add(number)
  }
  return [...numbers]
}

/** Gitea 没有原生父级：子票正文第一个非空行 `Part of #N`。 */
export function parseParentNumber(body: string): number | null {
  const first = body.split(/\r?\n/).find((line) => line.trim().length > 0)
  if (first === undefined) return null
  const match = /^part of #(\d+)$/i.exec(first.trim())
  if (match?.[1] === undefined) return null
  return positiveNumber(Number(match[1]))
}

/** 依赖接口不可用时的正文回退：`Blocked by: N, N`。 */
export function parseBlockedByNumbers(body: string): number[] {
  const match = /^\s*blocked by\s*[:：]\s*(.+)$/im.exec(body)
  if (match?.[1] === undefined) return []
  const numbers = new Set<number>()
  for (const piece of match[1].split(',')) {
    const number = positiveNumber(Number(piece.trim()))
    if (number !== null) numbers.add(number)
  }
  return [...numbers]
}

function countOpenBlockers(
  numbers: readonly number[],
  byNumber: ReadonlyMap<number, RawIssue>,
): number {
  let count = 0
  for (const number of numbers) {
    const raw = byNumber.get(number)
    if (raw?.state !== 'closed') count += 1
  }
  return count
}

function positiveNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null
}

function nonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function nonEmpty(value: unknown): string | null {
  const string = text(value).trim()
  return string.length > 0 ? string : null
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function loginOf(value: unknown): string | null {
  if (typeof value === 'string') return nonEmpty(value)
  if (typeof value === 'object' && value !== null && 'login' in value) {
    return nonEmpty(value.login)
  }
  return null
}

function namesOf(values: readonly RawLabel[] | null | undefined): string[] {
  if (values === undefined || values === null) return []
  return values.flatMap((value) => {
    const name = nonEmpty(value.name)
    return name === null ? [] : [name]
  })
}

function loginsOf(values: readonly RawUser[] | null | undefined): string[] {
  if (values === undefined || values === null) return []
  const logins: string[] = []
  for (const value of values) {
    const login = loginOf(value)
    if (login !== null) logins.push(login)
  }
  return [...new Set(logins)]
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
