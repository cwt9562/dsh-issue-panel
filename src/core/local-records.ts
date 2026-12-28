/**
 * 本地 Markdown 工单的交付/验收记录。
 *
 * 记录是人可读的 Markdown 段落：
 *
 *   ## 交付
 *   - 时间：2026-12-28T11:00:00+08:00
 *   - 改动：src/a.ts, src/b.ts
 *   - 证据：.scratch/foo/evidence/01.png
 *
 * 英文标题/字段同样识别，但 flow-* 技能主要写中文。
 */
import type { LocalRecord } from '../protocol/workflow.ts'

const RECORD_HEADING = /^#{2,3}\s+(交付|验收|handoff|acceptance)\s*$/i
const ANY_HEADING = /^#{1,6}\s/
const FIELD = /^\s*[-*]\s*([^:：]+?)\s*[:：]\s*(.*?)\s*$/
const STATUS = /^(\s*(?:\*\*)?Status(?:\*\*)?\s*[:：]\s*(?:\*\*)?\s*).*$/im

const ACCEPTED = new Set(['通过', '接受', 'accepted', 'accept', 'approved', 'approve', 'pass'])
const REJECTED = new Set([
  '打回',
  '拒绝',
  'rejected',
  'reject',
  'changes-requested',
  'request-changes',
])

interface RawSection {
  readonly kind: 'handoff' | 'acceptance'
  readonly lines: string[]
}

/** 解析票文件里的全部交付/验收记录，按时间升序返回。 */
export function parseLocalRecords(markdown: string): LocalRecord[] {
  const records: LocalRecord[] = []
  for (const section of readSections(markdown)) {
    const record = toRecord(section)
    if (record !== undefined) records.push(record)
  }
  return records.sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
}

function readSections(markdown: string): RawSection[] {
  const sections: RawSection[] = []
  let current: RawSection | undefined
  for (const line of markdown.split(/\r?\n/)) {
    const heading = RECORD_HEADING.exec(line)
    if (heading !== null) {
      const word = heading[1]?.toLowerCase() ?? ''
      current = {
        kind: word === '验收' || word === 'acceptance' ? 'acceptance' : 'handoff',
        lines: [],
      }
      sections.push(current)
      continue
    }
    if (current === undefined) continue
    if (ANY_HEADING.test(line)) {
      current = undefined
      continue
    }
    current.lines.push(line)
  }
  return sections
}

function toRecord(section: RawSection): LocalRecord | undefined {
  const fields = readFields(section.lines)
  const at = pick(fields, ['时间', 'time', 'at'])
  if (at === undefined || Number.isNaN(Date.parse(at))) return undefined

  const verdict =
    section.kind === 'acceptance' ? readVerdict(pick(fields, ['结论', 'verdict'])) : null
  if (section.kind === 'acceptance' && verdict === null) return undefined

  return {
    kind: section.kind,
    at,
    changed: splitList(pick(fields, ['改动', '变更', 'changed'])),
    evidence: splitList(pick(fields, ['证据', 'evidence'])),
    verdict,
    by: clean(pick(fields, ['谁', 'by'])),
    note: clean(pick(fields, ['备注', 'note'])),
  }
}

function readFields(lines: readonly string[]): Map<string, string> {
  const fields = new Map<string, string>()
  for (const line of lines) {
    const match = FIELD.exec(line)
    const key = match?.[1]?.trim().toLowerCase()
    const value = match?.[2]?.trim()
    if (key === undefined || value === undefined || fields.has(key)) continue
    fields.set(key, value)
  }
  return fields
}

function pick(fields: ReadonlyMap<string, string>, names: readonly string[]): string | undefined {
  for (const name of names) {
    const value = fields.get(name.toLowerCase())
    if (value !== undefined && value.length > 0) return value
  }
  return undefined
}

function readVerdict(value: string | undefined): 'accepted' | 'rejected' | null {
  if (value === undefined) return null
  const original = value.trim()
  const normalized = original.toLowerCase()
  if (ACCEPTED.has(original) || ACCEPTED.has(normalized)) return 'accepted'
  if (REJECTED.has(original) || REJECTED.has(normalized)) return 'rejected'
  return null
}

function splitList(value: string | undefined): string[] {
  if (value === undefined) return []
  return value
    .split(/[,，;；]/)
    .map((part) => clean(part))
    .filter((part): part is string => part !== null && part.length > 0)
}

function clean(value: string | undefined): string | null {
  if (value === undefined) return null
  const trimmed = value
    .trim()
    .replace(/^`+|`+$/g, '')
    .trim()
  return trimmed.length === 0 ? null : trimmed
}

/** 追加一条通过/打回的验收记录（中文标题/字段）。 */
export function appendAcceptanceRecord(
  markdown: string,
  input: {
    readonly at: string
    readonly verdict: 'accepted' | 'rejected'
    readonly by?: string
    readonly note?: string
  },
): string {
  const lines = [
    '',
    '## 验收',
    '',
    `- 时间：${input.at}`,
    `- 结论：${input.verdict === 'accepted' ? '通过' : '打回'}`,
  ]
  if (input.by !== undefined && input.by.trim().length > 0)
    lines.push(`- 谁：${singleLine(input.by)}`)
  if (input.note !== undefined && input.note.trim().length > 0)
    lines.push(`- 备注：${singleLine(input.note)}`)
  return appendBlock(markdown, lines.join('\n'))
}

/** 改工单顶部的 Status 行为指定值；没有 Status 行时补在标题后面。 */
export function setLocalStatus(markdown: string, status: string): string {
  if (STATUS.test(markdown)) return markdown.replace(STATUS, `$1${status}`)

  const lines = markdown.split(/\r?\n/)
  const firstHeading = lines.findIndex((line) => /^#\s/.test(line))
  if (firstHeading === -1) return `Status: ${status}\n\n${markdown}`
  lines.splice(firstHeading + 1, 0, '', `Status: ${status}`)
  return lines.join('\n')
}

/** 取工单顶部第一条 Status 的值。 */
export function readLocalStatus(markdown: string): string | null {
  const match = STATUS.exec(markdown)
  if (match === null) return null
  const value = match[0].slice(match[1]?.length ?? 0).trim()
  return value.length === 0 ? null : value
}

function appendBlock(markdown: string, block: string): string {
  const trimmed = markdown.replace(/\s+$/u, '')
  return `${trimmed}\n${block}\n`
}

function singleLine(value: string): string {
  return value.replace(/\s*\r?\n\s*/g, ' ').trim()
}
