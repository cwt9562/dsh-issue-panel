/** 界面里的时间显示。输入是 ISO 时间或毫秒时间戳。 */
import { M } from './messages.ts'

const DATE_TIME = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const FULL_DATE_TIME = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatTime(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value : '—'
  return DATE_TIME.format(date)
}

export function formatFullTime(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return typeof value === 'string' ? value : '—'
  return FULL_DATE_TIME.format(date)
}

/** 里程碑统一显示成 x.y.z；不是数字版本名时原样显示。 */
export function formatMilestone(name: string): string {
  const match = /^[vV]?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(name.trim())
  if (match === null) return name
  return `${match[1] ?? '0'}.${match[2] ?? '0'}.${match[3] ?? '0'}`
}

/** 列表里的短相对时间；超过几周的旧票退回固定月日。 */
export function formatRelativeTime(
  value: string | number | null | undefined,
  now: number = Date.now(),
): string {
  if (value === null || value === undefined) return '—'
  const date = new Date(value)
  const timestamp = date.getTime()
  if (Number.isNaN(timestamp)) return typeof value === 'string' ? value : '—'
  const elapsed = Math.max(0, now - timestamp)
  const minutes = Math.floor(elapsed / 60_000)
  if (minutes < 1) return M.time.justNow
  if (minutes < 60) return M.time.minutesAgo(minutes)
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return M.time.hoursAgo(hours)
  const days = Math.floor(hours / 24)
  if (days === 1) return M.time.yesterday
  if (days < 7) return M.time.daysAgo(days)
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return M.time.weeksAgo(weeks)
  return formatTime(value)
}
