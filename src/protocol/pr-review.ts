/** PR 验收判断：客户端与 Host 共用同一套逻辑。 */
import type { PullRequestInfo, ReviewInfo } from './workflow.ts'

export interface PrVerdict {
  readonly approvedAtHead: boolean
  readonly approvers: readonly string[]
  readonly changesRequested: boolean
}

/** 对当前 head 计算一份 PR 的验收状态。后推的 commit 会让旧批准失效。 */
export function evaluatePr(pr: PullRequestInfo): PrVerdict {
  const sorted = [...pr.reviews].sort(
    (left, right) => timeOf(left.submittedAt) - timeOf(right.submittedAt),
  )
  const latest = new Map<string, ReviewInfo>()
  for (const review of sorted) {
    if (review.state === 'commented' || review.state === 'other') continue
    latest.set(review.login, review)
  }
  const values = [...latest.values()]
  const changesRequested = values.some((review) => review.state === 'changes-requested')
  const approvers = values
    .filter(
      (review) =>
        review.state === 'approved' &&
        review.commitSha === pr.headSha &&
        review.login !== pr.author,
    )
    .map((review) => review.login)
  return {
    approvedAtHead: !changesRequested && approvers.length > 0,
    approvers,
    changesRequested,
  }
}

function timeOf(value: string): number {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}
