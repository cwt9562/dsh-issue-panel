import { describe, expect, it } from 'vitest'

import { formatMilestone, formatRelativeTime } from './format.ts'

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-28T12:00:00.000Z')

  it('按刚刚、分钟、小时、天和周显示相对时间', () => {
    expect(formatRelativeTime(new Date(now - 20_000).toISOString(), now)).toBe('刚刚')
    expect(formatRelativeTime(new Date(now - 5 * 60_000).toISOString(), now)).toBe('5 分钟前')
    expect(formatRelativeTime(new Date(now - 2 * 3_600_000).toISOString(), now)).toBe('2 小时前')
    expect(formatRelativeTime(new Date(now - 30 * 3_600_000).toISOString(), now)).toBe('昨天')
    expect(formatRelativeTime(new Date(now - 3 * 86_400_000).toISOString(), now)).toBe('3 天前')
    expect(formatRelativeTime(new Date(now - 14 * 86_400_000).toISOString(), now)).toBe('2 周前')
  })

  it('没有有效时间时显示横线，超过几周退回固定月日', () => {
    expect(formatRelativeTime(null, now)).toBe('—')
    expect(formatRelativeTime('not-a-date', now)).toBe('not-a-date')
    expect(formatRelativeTime(new Date(now - 60 * 86_400_000).toISOString(), now)).toMatch(
      /\d{2}[/-]\d{2}/,
    )
  })
})

describe('formatMilestone', () => {
  it('把版本名统一成 x.y.z 格式，非版本名原样保留', () => {
    expect(formatMilestone('v1.9')).toBe('1.9.0')
    expect(formatMilestone('1.9')).toBe('1.9.0')
    expect(formatMilestone('v1.9.3')).toBe('1.9.3')
    expect(formatMilestone('v2.0')).toBe('2.0.0')
    expect(formatMilestone('2026 平台版')).toBe('2026 平台版')
  })
})
