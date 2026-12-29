/** 工单列表的纯筛选规则：搜索、指派人 / 里程碑、状态筛选和树形祖先上下文。 */
import type { IssueView, Stage } from '../protocol/workflow.ts'

export type BucketId = 'all' | 'open' | 'closing' | 'blocked' | 'closed'

export const BUCKET_IDS: readonly BucketId[] = ['all', 'open', 'closing', 'blocked', 'closed']
export const ANY_VALUE = ''
export const NONE_VALUE = '__none__'

const TERMINAL: ReadonlySet<Stage> = new Set(['closed', 'abandoned'])
const CLOSING: ReadonlySet<Stage> = new Set(['awaiting-acceptance', 'closing'])

function isActiveItem(item: IssueView): boolean {
  return !TERMINAL.has(item.derived.stage)
}

export function isBlockedItem(item: IssueView): boolean {
  return isActiveItem(item) && item.derived.blocked
}

export function inBucket(item: IssueView, bucket: BucketId): boolean {
  if (bucket === 'all') return true
  if (bucket === 'open') return isActiveItem(item)
  if (bucket === 'closing') return CLOSING.has(item.derived.stage)
  if (bucket === 'blocked') return isBlockedItem(item)
  return TERMINAL.has(item.derived.stage)
}

/** 没有 number 的票也从 ref 里去掉数字前导零；不会改动普通文本 ref。 */
export function displayRef(item: IssueView): string {
  if (item.number !== null) return `#${String(item.number)}`
  const match = /^#0+(\d+)$/.exec(item.ref)
  return match?.[1] === undefined ? item.ref : `#${match[1]}`
}

export function filterIssueBase(
  items: readonly IssueView[],
  query: string,
  assignee: string,
  milestone: string,
): IssueView[] {
  const needle = query.trim().toLowerCase()
  return items.filter(
    (item) =>
      matchesSearch(item, needle) &&
      matchesAssignee(item, assignee) &&
      matchesMilestone(item, milestone),
  )
}

function matchesSearch(item: IssueView, needle: string): boolean {
  if (needle.length === 0) return true
  return (
    item.title.toLowerCase().includes(needle) || displayRef(item).toLowerCase().includes(needle)
  )
}

function matchesAssignee(item: IssueView, value: string): boolean {
  if (value === ANY_VALUE) return true
  if (value === NONE_VALUE) return item.assignees.length === 0
  return item.assignees.includes(value)
}

function matchesMilestone(item: IssueView, value: string): boolean {
  if (value === ANY_VALUE) return true
  if (value === NONE_VALUE) return item.milestone === null || item.milestone.length === 0
  return item.milestone === value
}

export function countBuckets(items: readonly IssueView[]): Record<BucketId, number> {
  const counts: Record<BucketId, number> = { all: 0, open: 0, closing: 0, blocked: 0, closed: 0 }
  for (const item of items) {
    for (const bucket of BUCKET_IDS) {
      if (inBucket(item, bucket)) counts[bucket] += 1
    }
  }
  return counts
}

/** 筛选后的树保留匹配票的祖先，避免子票脱离父票上下文。 */
export function withAncestors(
  selected: readonly IssueView[],
  all: readonly IssueView[],
): IssueView[] {
  const byKey = new Map(all.map((item) => [item.key, item]))
  const included = new Set(selected.map((item) => item.key))
  for (const item of selected) {
    let parentKey = item.parent
    const visited = new Set<string>()
    while (parentKey !== null && !included.has(parentKey) && !visited.has(parentKey)) {
      visited.add(parentKey)
      const parent = byKey.get(parentKey)
      if (parent === undefined) break
      included.add(parent.key)
      parentKey = parent.parent
    }
  }
  return all.filter((item) => included.has(item.key))
}
