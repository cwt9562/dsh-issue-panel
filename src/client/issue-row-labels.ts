/** 工单行标签分类与显示名：分类仍按 tracker 的英文标签识别，状态名只在界面显示中文。 */
import { M } from './messages.ts'

export const STATUS_TONES: Readonly<Record<string, string>> = {
  'needs-triage': '#64748b',
  'needs-info': '#b45309',
  'ready-for-agent': '#2563eb',
  'ready-for-human': '#0f766e',
  wontfix: '#6b7280',
  blocked: '#c2410c',
}

export const TYPE_TONES: Readonly<Record<string, string>> = {
  bug: '#be123c',
  enhancement: '#15803d',
  task: '#4f46e5',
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

const STATUS_NAMES: Readonly<Record<string, string>> = M.issue.statusNames

export function displayStatusLabel(label: string | null): string | null {
  if (label === null) return null
  return STATUS_NAMES[label.toLowerCase()] ?? label
}
