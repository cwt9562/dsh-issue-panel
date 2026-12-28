import { describe, expect, it } from 'vitest'

import { formatRelativeTime } from './format.ts'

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
