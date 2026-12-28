/**
 * 本地 Markdown 工单读取。
 *
 * 约定沿用 Matt 的本地跟踪器：
 *   .scratch/<feature>/spec.md
 *   .scratch/<feature>/issues/NN-slug.md
 * 票头用 Status:、Parent:、Blocked by:；交付/验收记录见 core/local-records.ts。
 */
import type { Dirent } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

import { parseLocalRecords, readLocalStatus } from '../../core/local-records.ts'
import type { WorkItem } from '../../protocol/workflow.ts'

export interface LocalReadResult {
  readonly items: readonly WorkItem[]
  readonly warnings: readonly string[]
}

interface Pending {
  readonly featureDir: string
  readonly item: WorkItem
  readonly parentNumber: number | null
  readonly blockerNumbers: readonly number[]
}

/** 读取工作区里的全部本地票。没有 .scratch 时返回空列表。 */
export async function readLocalItems(workspaceRoot: string): Promise<LocalReadResult> {
  const scratch = join(workspaceRoot, '.scratch')
  const features = await safeReadDir(scratch)
  if (features === undefined) return { items: [], warnings: [] }

  const pending: Pending[] = []
  const warnings: string[] = []
  for (const feature of features) {
    if (!feature.isDirectory()) continue
    const featureDir = join(scratch, feature.name)
    const issuesDir = join(featureDir, 'issues')
    const files = await safeReadDir(issuesDir)
    if (files === undefined) continue
    for (const file of files) {
      if (!file.isFile() || !file.name.endsWith('.md')) continue
      const absolute = join(issuesDir, file.name)
      pending.push(await readIssue(workspaceRoot, featureDir, absolute, file.name))
    }
  }

  const byNumber = numberIndex(pending)
  const stateByKey = new Map(pending.map((entry) => [entry.item.key, entry.item.state]))
  const items = pending.map((entry) => resolveLinks(entry, byNumber, stateByKey, warnings))
  items.sort((left, right) => left.key.localeCompare(right.key))
  return { items, warnings }
}

async function readIssue(
  workspaceRoot: string,
  featureDir: string,
  absolute: string,
  fileName: string,
): Promise<Pending> {
  const body = await readFile(absolute, 'utf8')
  const relativePath = relative(workspaceRoot, absolute).split(sep).join('/')
  const status = readLocalStatus(body)
  const front = frontMatter(body)
  const records = parseLocalRecords(body)
  const number = numberFromFile(fileName)
  const fileStat = await stat(absolute)
  const title = readTitle(body, fileName)
  const key = localKey(relativePath)
  const item: WorkItem = {
    key,
    ref: number === null ? relativePath : `#${String(number).padStart(2, '0')}`,
    number,
    title,
    url: null,
    body,
    state: status?.toLowerCase() === 'resolved' ? 'closed' : 'open',
    labels: readLabels(front),
    milestone: readMilestone(front),
    author: null,
    assignees: [],
    parent: null,
    children: [],
    blockedCount: 0,
    createdAt: fileStat.birthtime.toISOString(),
    updatedAt: fileStat.mtime.toISOString(),
    closedAt: null,
    source: 'local',
    localStatus: status,
    records,
    prs: [],
  }
  return {
    featureDir,
    item,
    parentNumber: readNumberField(front, 'Parent'),
    blockerNumbers: readBlockerNumbers(front),
  }
}

function resolveLinks(
  entry: Pending,
  byNumber: ReadonlyMap<string, ReadonlyMap<number, string>>,
  stateByKey: ReadonlyMap<string, WorkItem['state']>,
  warnings: string[],
): WorkItem {
  const numbers = byNumber.get(entry.featureDir)
  const find = (number: number): string | null => numbers?.get(number) ?? null

  let parent: string | null = null
  if (entry.parentNumber !== null) {
    parent = find(entry.parentNumber)
    if (parent === null)
      warnings.push(`${entry.item.ref}: Parent 指向的 #${String(entry.parentNumber)} 不存在`)
  }

  const blockerKeys: string[] = []
  for (const number of entry.blockerNumbers) {
    const key = find(number)
    if (key === null) warnings.push(`${entry.item.ref}: Blocked by 里的 #${String(number)} 不存在`)
    else blockerKeys.push(key)
  }
  return {
    ...entry.item,
    parent,
    blockedCount: blockerKeys.filter((key) => stateByKey.get(key) !== 'closed').length,
  }
}

function numberIndex(
  pending: readonly Pending[],
): ReadonlyMap<string, ReadonlyMap<number, string>> {
  const result = new Map<string, Map<number, string>>()
  for (const entry of pending) {
    if (entry.item.number === null) continue
    let feature = result.get(entry.featureDir)
    if (feature === undefined) {
      feature = new Map<number, string>()
      result.set(entry.featureDir, feature)
    }
    feature.set(entry.item.number, entry.item.key)
  }
  return result
}

function frontMatter(body: string): string {
  return body.split(/^##\s/m, 1)[0] ?? body
}

function numberFromFile(fileName: string): number | null {
  const match = /^(\d+)/.exec(fileName)
  if (match?.[1] === undefined) return null
  const value = Number.parseInt(match[1], 10)
  return Number.isInteger(value) ? value : null
}

function readTitle(body: string, fileName: string): string {
  const match = /^#\s+(.+)$/m.exec(body)
  if (match?.[1] !== undefined) {
    const raw = match[1].trim()
    const number = numberFromFile(fileName)
    if (number !== null) {
      const prefix = new RegExp(`^0*${String(number)}(?=\\s|[:：.、-])\\s*[:：.、-]?\\s*`)
      const stripped = raw.replace(prefix, '').trim()
      if (stripped.length > 0) return stripped
    }
    return raw
  }
  return fileName.replace(/\.md$/i, '').replace(/[-_]+/g, ' ')
}

function readNumberField(front: string, name: string): number | null {
  const expression = new RegExp(`^\\s*(?:\\*\\*)?${name}(?:\\*\\*)?\\s*[:：]\\s*(.+?)\\s*$`, 'im')
  const value = expression.exec(front)?.[1]
  if (value === undefined) return null
  const match = /\d+/.exec(value)
  return match === null ? null : Number.parseInt(match[0], 10)
}

function readBlockerNumbers(front: string): readonly number[] {
  const expression = /^\s*(?:\*\*)?Blocked by(?:\*\*)?\s*[:：]\s*(.+?)\s*$/im
  const value = expression.exec(front)?.[1]
  if (value === undefined || /^(none|无|can start)/i.test(value.trim())) return []
  const numbers: number[] = []
  for (const match of value.matchAll(/\d+/g)) numbers.push(Number.parseInt(match[0], 10))
  return numbers
}

function readLabels(front: string): readonly string[] {
  const match = /^\s*(?:\*\*)?(?:Labels?|Tags?|标签)(?:\*\*)?\s*[:：]\s*(.+?)\s*$/im.exec(front)
  const value = match?.[1]
  if (value === undefined || /^(none|无|-|—)$/i.test(value.trim())) return []
  const labels: string[] = []
  for (const piece of value.split(/[,，、;；]/)) {
    const label = piece.trim().replace(/^`+|`+$/g, '')
    if (label.length > 0 && !labels.includes(label)) labels.push(label)
  }
  return labels
}

function readMilestone(front: string): string | null {
  const match = /^\s*(?:\*\*)?(?:Milestone|里程碑)(?:\*\*)?\s*[:：]\s*(.+?)\s*$/im.exec(front)
  const value = match?.[1]?.trim().replace(/^`+|`+$/g, '')
  if (value === undefined || value.length === 0 || /^(none|无|-|—)$/i.test(value)) return null
  return value
}

export function localKey(relativePath: string): string {
  return `local:${relativePath}`
}

async function safeReadDir(directory: string): Promise<Dirent[] | undefined> {
  try {
    return await readdir(directory, { withFileTypes: true })
  } catch (error) {
    if (isNotFound(error)) return undefined
    throw error
  }
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
