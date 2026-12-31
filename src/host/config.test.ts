import { describe, expect, it } from 'vitest'

import { Config } from './config.ts'

describe('DIP 插件配置', () => {
  it('默认关闭自动创建 worktree', () => {
    expect(Config.parse({})).toEqual({ autoWorktree: false })
  })

  it('接受开启 autoWorktree', () => {
    expect(Config.parse({ autoWorktree: true })).toEqual({ autoWorktree: true })
  })

  it('拒绝非布尔的 autoWorktree', () => {
    expect(Config.safeParse({ autoWorktree: 'true' }).success).toBe(false)
    expect(Config.safeParse({ autoWorktree: 1 }).success).toBe(false)
  })
})
