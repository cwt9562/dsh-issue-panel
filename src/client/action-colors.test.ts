import { describe, expect, it } from 'vitest'

import { FLOW } from '../protocol/workflow.ts'
import { actionCategory } from './action-colors.ts'

describe('actionCategory', () => {
  it('flow-fix 与 flow-impl 共用实现色', () => {
    expect(actionCategory(FLOW.fix)).toBe('impl')
    expect(actionCategory(FLOW.impl)).toBe('impl')
  })
})
