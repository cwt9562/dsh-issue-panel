import { describe, expect, it } from 'vitest'

import { NEXT_STEPS_LANG } from '../../protocol/next-steps.ts'
import { FLOW_SKILL_NAMES } from '../../protocol/workflow.ts'
import { FLOW_SKILL_DEFINITIONS } from './index.ts'

describe('flow-* 技能收尾约定', () => {
  it('每个 flow-* 运行时技能都带建议块约定与格式样例', () => {
    expect(FLOW_SKILL_DEFINITIONS.map((skill) => skill.name).sort()).toEqual(
      [...FLOW_SKILL_NAMES].sort(),
    )
    for (const skill of FLOW_SKILL_DEFINITIONS) {
      expect(skill.content).toContain('```' + NEXT_STEPS_LANG)
      expect(skill.content).toContain('"suggestions"')
      expect(skill.content).toContain('第一条是最推荐的下一步')
    }
  })
})
