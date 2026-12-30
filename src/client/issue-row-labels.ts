/**
 * 工单行标签分类与状态显示：分类仍按 tracker 的英文标签识别。
 * 状态标签跟随推导阶段，保证与同一行的主推快捷按钮说的是同一件事；
 * 就绪阶段按 tracker 的 ready-for-* 标签区分待实现 / 待人工。
 */
import { STAGE_LABELS, type IssueView, type Stage } from '../protocol/workflow.ts'
import { ACTION_PALETTES } from './action-colors.ts'
import { isBlockedItem } from './issue-filters.ts'
import { M } from './messages.ts'

export const STATUS_TONES: Readonly<Record<string, string>> = {
  'needs-triage': ACTION_PALETTES.plan.accent,
  'needs-info': '#b45309',
  'ready-for-agent': ACTION_PALETTES.impl.accent,
  'ready-for-human': ACTION_PALETTES.impl.accent,
  wontfix: ACTION_PALETTES.neutral.accent,
  blocked: '#c2410c',
}

export const TYPE_TONES: Readonly<Record<string, string>> = {
  bug: '#be123c',
  enhancement: '#3f8a62',
  task: '#5b5fc0',
}

export const STAGE_TONES: Readonly<Record<Stage, string>> = {
  'needs-triage': ACTION_PALETTES.plan.accent,
  'needs-info': '#b45309',
  ready: ACTION_PALETTES.impl.accent,
  'in-progress': ACTION_PALETTES.impl.accent,
  'awaiting-acceptance': ACTION_PALETTES.verify.accent,
  closing: ACTION_PALETTES.verify.accent,
  umbrella: ACTION_PALETTES.neutral.accent,
  closed: ACTION_PALETTES.neutral.accent,
  abandoned: ACTION_PALETTES.neutral.accent,
}

export interface SplitLabels {
  readonly status: string | null
  readonly types: readonly string[]
  readonly others: readonly string[]
}

export function splitLabels(labels: readonly string[]): SplitLabels {
  const status = labels.find((label) => Object.hasOwn(STATUS_TONES, label.toLowerCase())) ?? null
  return {
    status,
    types: labels.filter((label) => Object.hasOwn(TYPE_TONES, label.toLowerCase())),
    others: labels.filter(
      (label) =>
        !Object.hasOwn(STATUS_TONES, label.toLowerCase()) &&
        !Object.hasOwn(TYPE_TONES, label.toLowerCase()),
    ),
  }
}

const READY_LABELS: Readonly<Record<string, string>> = M.issue.readyLabels

export interface StatusTagView {
  readonly label: string
  readonly tone: string
  readonly title: string | null
}

/** 状态标签以推导阶段为准；悬停时保留 tracker 原始状态标签。 */
export function statusTagFor(item: IssueView, status: string | null): StatusTagView {
  if (isBlockedItem(item)) {
    return {
      label: M.issue.blocked,
      tone: STATUS_TONES.blocked ?? '#c2410c',
      title: status ?? 'blocked',
    }
  }
  const stage = item.derived.stage
  if (stage === 'ready' && status !== null) {
    const readyLabel = READY_LABELS[status.toLowerCase()]
    if (readyLabel !== undefined) {
      return {
        label: readyLabel,
        tone: STATUS_TONES[status.toLowerCase()] ?? STAGE_TONES.ready,
        title: status,
      }
    }
  }
  return {
    label: STAGE_LABELS[stage],
    tone: STAGE_TONES[stage],
    title: status,
  }
}
