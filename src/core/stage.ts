/**
 * 流程阶段推导。纯函数：输入归一化的工单事实，输出阶段、主推技能、可用技能与依据。
 *
 * 关键约束：
 * - 不新增状态标签；Matt 的标签只当“是否就绪”的信号。
 * - GitHub 的开工 / 待验收 / 已验收用 assignee、PR、review 推导。
 * - 本地 Markdown 用 Status 与 交付 / 验收 记录推导，不显示“实现中”。
 */
import {
  CHAT_ACTION,
  FLOW,
  type IssueView,
  type LocalRecord,
  type Stage,
  type StageInfo,
  type WorkItem,
} from '../protocol/workflow.ts'
import { evaluatePr } from '../protocol/pr-review.ts'

/** 把所有票的 parent 链接成 children，并返回新对象（不修改输入）。 */
export function withLinkedChildren(items: readonly WorkItem[]): WorkItem[] {
  const children = new Map<string, string[]>()
  for (const item of items) {
    if (item.parent === null) continue
    const list = children.get(item.parent)
    if (list === undefined) children.set(item.parent, [item.key])
    else list.push(item.key)
  }
  return items.map((item) => ({ ...item, children: children.get(item.key) ?? [] }))
}

/** 组装给界面的视图：推导阶段、子票进度、是否等我处理。 */
export function buildIssueViews(items: readonly WorkItem[], viewer: string | null): IssueView[] {
  const byKey = new Map(items.map((item) => [item.key, item]))
  return items.map((item) => {
    const derived = deriveStage(item, byKey)
    const children = item.children
      .map((key) => byKey.get(key))
      .filter((child): child is WorkItem => child !== undefined)
    return {
      ...item,
      derived,
      childTotal: item.children.length,
      childClosed: children.filter((child) => child.state === 'closed').length,
      needsMe: needsMe(item, derived, viewer),
    }
  })
}

/** 推导一张票的阶段。 */
export function deriveStage(item: WorkItem, byKey: ReadonlyMap<string, WorkItem>): StageInfo {
  const blocked = item.blockedCount > 0
  const reasons: string[] = []
  if (blocked) reasons.push(`有 ${String(item.blockedCount)} 个未关闭的阻塞项`)

  const result = deriveRawStage(item, byKey, reasons)
  const advice = adviceForStage(result.stage, item)
  const disabled: string[] = blocked
    ? advice.options.filter((skill) => skill === FLOW.impl || skill === FLOW.fix)
    : []
  const primary = disabled.includes(advice.primary) ? CHAT_ACTION : advice.primary
  return {
    stage: result.stage,
    primarySkill: primary,
    skillOptions: advice.options,
    disabledSkills: disabled,
    reasons,
    blocked,
    rejected: result.rejected,
  }
}

interface RawStage {
  readonly stage: Stage
  readonly rejected: boolean
}

function deriveRawStage(
  item: WorkItem,
  byKey: ReadonlyMap<string, WorkItem>,
  reasons: string[],
): RawStage {
  const wontfix = hasLabel(item, 'wontfix') || item.localStatus?.toLowerCase() === 'wontfix'
  if (wontfix) {
    reasons.push(item.localStatus !== null ? 'Status: wontfix' : '标签 wontfix')
    return { stage: 'abandoned', rejected: false }
  }
  if (item.state === 'closed') {
    reasons.push('工单已关闭')
    return { stage: 'closed', rejected: false }
  }
  if (item.children.length > 0) {
    const closed = item.children.filter((key) => byKey.get(key)?.state === 'closed').length
    reasons.push(`子票 ${String(closed)}/${String(item.children.length)} 已关闭`)
    return { stage: closed === item.children.length ? 'closing' : 'umbrella', rejected: false }
  }
  if (item.source === 'local') return deriveLocalStage(item, reasons)
  return deriveGithubStage(item, reasons)
}

function deriveLocalStage(item: WorkItem, reasons: string[]): RawStage {
  const records = [...item.records].sort(
    (left, right) => Date.parse(left.at) - Date.parse(right.at),
  )
  const last = lastRecord(records)
  if (last?.kind === 'handoff') {
    reasons.push(`最新记录是交付（${last.at}）`)
    return { stage: 'awaiting-acceptance', rejected: false }
  }
  if (last?.kind === 'acceptance' && hasEarlierHandoff(records)) {
    if (last.verdict === 'accepted') {
      reasons.push(`最新记录是验收通过（${last.at}）`)
      return { stage: 'closing', rejected: false }
    }
    reasons.push(`最新记录是验收打回（${last.at}）`)
    return { stage: 'ready', rejected: true }
  }

  const status = item.localStatus?.toLowerCase() ?? ''
  if (status === 'needs-info') {
    reasons.push('Status: needs-info')
    return { stage: 'needs-info', rejected: false }
  }
  if (isReadyStatus(status)) {
    reasons.push(`Status: ${status}`)
    return { stage: 'ready', rejected: false }
  }
  reasons.push(status.length === 0 ? '没有 Status 行' : `Status: ${status}`)
  return { stage: 'needs-triage', rejected: false }
}

function deriveGithubStage(item: WorkItem, reasons: string[]): RawStage {
  const openPrs = item.prs.filter((pr) => pr.state === 'open')
  if (openPrs.length > 0) {
    const verdicts = openPrs.map((pr) => ({ pr, verdict: evaluatePr(pr) }))
    const approved = verdicts.find(({ pr, verdict }) => !pr.isDraft && verdict.approvedAtHead)
    if (approved !== undefined) {
      reasons.push(
        `PR #${String(approved.pr.number)} 已在当前 head 被 ${approved.verdict.approvers.join('、')} 验收`,
      )
      return { stage: 'closing', rejected: false }
    }
    const rejected = verdicts.find(({ pr, verdict }) => !pr.isDraft && verdict.changesRequested)
    if (rejected !== undefined) {
      reasons.push(`PR #${String(rejected.pr.number)} 被要求修改`)
      return { stage: 'in-progress', rejected: true }
    }
    const awaiting = verdicts.find(({ pr }) => !pr.isDraft)
    if (awaiting !== undefined) {
      reasons.push(`PR #${String(awaiting.pr.number)} 已就绪，等待验收`)
      return { stage: 'awaiting-acceptance', rejected: false }
    }
    const pr = openPrs[0]
    if (pr !== undefined) reasons.push(`PR #${String(pr.number)} 还是草稿`)
    return { stage: 'in-progress', rejected: false }
  }

  const merged = item.prs.find((pr) => pr.state === 'merged')
  if (merged !== undefined) {
    reasons.push(`PR #${String(merged.number)} 已合入，工单还没关`)
    return { stage: 'closing', rejected: false }
  }

  if (item.assignees.length > 0) {
    reasons.push(`已指派：${item.assignees.map((login) => `@${login}`).join('、')}`)
    return { stage: 'in-progress', rejected: false }
  }
  if (hasLabel(item, 'needs-info')) {
    reasons.push('标签 needs-info')
    return { stage: 'needs-info', rejected: false }
  }
  if (hasLabel(item, 'ready-for-agent') || hasLabel(item, 'ready-for-human')) {
    reasons.push('标签 ready-for-agent / ready-for-human')
    return { stage: 'ready', rejected: false }
  }
  reasons.push(hasLabel(item, 'needs-triage') ? '标签 needs-triage' : '没有状态标签')
  return { stage: 'needs-triage', rejected: false }
}

interface Advice {
  readonly primary: string
  readonly options: string[]
}

function adviceForStage(stage: Stage, item: WorkItem): Advice {
  const bug = hasLabel(item, 'bug')
  switch (stage) {
    case 'needs-triage':
      return bug
        ? {
            primary: FLOW.fix,
            options: [FLOW.fix, 'diagnosing-bugs', 'research', 'prototype', 'wayfinder'],
          }
        : {
            primary: FLOW.triageGrill,
            options: [FLOW.triageGrill, FLOW.toSpec, 'research', 'prototype', 'wayfinder'],
          }
    case 'needs-info':
      return bug
        ? { primary: FLOW.fix, options: [FLOW.fix] }
        : { primary: FLOW.triageGrill, options: [FLOW.triageGrill, FLOW.toSpec] }
    case 'ready':
      return bug
        ? { primary: FLOW.fix, options: [FLOW.fix] }
        : {
            primary: FLOW.impl,
            options: [FLOW.impl, FLOW.toTickets, FLOW.assign, FLOW.toSpec, FLOW.triageGrill],
          }
    case 'in-progress':
      return bug
        ? { primary: FLOW.fix, options: [FLOW.fix, 'diagnosing-bugs'] }
        : {
            primary: FLOW.impl,
            options: [FLOW.impl, FLOW.toSpec, FLOW.toTickets, FLOW.triageGrill],
          }
    case 'awaiting-acceptance':
      return { primary: FLOW.verify, options: [FLOW.verify, 'code-review'] }
    case 'closing':
      return { primary: FLOW.close, options: [FLOW.close, FLOW.verify] }
    case 'umbrella':
    case 'closed':
    case 'abandoned':
      return { primary: CHAT_ACTION, options: [] }
  }
}

function needsMe(item: WorkItem, derived: StageInfo, viewer: string | null): boolean {
  if (viewer === null) return false
  if (derived.stage === 'closed' || derived.stage === 'abandoned' || derived.stage === 'umbrella') {
    return false
  }
  if (derived.stage === 'ready') return item.assignees.length === 0 && !derived.blocked
  if (derived.stage === 'closing') return true
  if (derived.stage === 'in-progress' && derived.rejected) {
    return item.assignees.includes(viewer) || item.author === viewer
  }
  if (derived.stage === 'needs-info') return item.author === viewer
  if (derived.stage === 'awaiting-acceptance') {
    if (item.author === viewer) return true
    return item.prs.some(
      (pr) =>
        pr.state === 'open' &&
        !pr.isDraft &&
        pr.requestedReviewers.includes(viewer) &&
        !evaluatePr(pr).approvedAtHead,
    )
  }
  return false
}

function hasLabel(item: WorkItem, label: string): boolean {
  return item.labels.some((entry) => entry.toLowerCase() === label)
}

function isReadyStatus(status: string): boolean {
  return status === 'ready-for-agent' || status === 'ready-for-human'
}

function lastRecord(records: readonly LocalRecord[]): LocalRecord | undefined {
  return records.at(-1)
}

function hasEarlierHandoff(records: readonly LocalRecord[]): boolean {
  return records.slice(0, -1).some((record) => record.kind === 'handoff')
}
