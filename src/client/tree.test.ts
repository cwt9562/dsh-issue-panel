import { describe, expect, it } from 'vitest'

import { githubIssue } from './issue-test-support.ts'
import { buildForest, visibleTreeRows } from './tree.ts'

describe('tree fallbacks', () => {
  it('父票不存在的孤立票降级为根行', () => {
    const orphan = githubIssue({ key: 'github:1', title: '孤立票', parent: 'missing' })
    const rows = visibleTreeRows(buildForest([orphan]), new Set())

    expect(rows.map((row) => row.item.key)).toEqual(['github:1'])
    expect(rows[0]?.depth).toBe(0)
  })

  it('循环父子关系不会无限递归，循环成员都降级为根行', () => {
    const first = githubIssue({ key: 'github:1', title: '甲', parent: 'github:2' })
    const second = githubIssue({ key: 'github:2', title: '乙', parent: 'github:1' })
    const rows = visibleTreeRows(buildForest([first, second]), new Set())

    expect(rows.map((row) => row.item.key)).toEqual(['github:1', 'github:2'])
    expect(rows.map((row) => row.depth)).toEqual([0, 0])
  })
})
