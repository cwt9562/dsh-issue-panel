import { describe, expect, it } from 'vitest'

import { FLOW } from '../../protocol/workflow.ts'
import type { DshLogger, SkillRegistrationLike, SkillRegistryLike } from '../dsh-types.ts'
import { buildFlowFix } from './flow-fix.ts'
import { buildFlowImpl } from './flow-impl.ts'
import { flowToSpec } from './flow-to-spec.ts'
import { flowSkillDefinitions, registerFlowSkills } from './index.ts'

const logger: DshLogger = { info: () => undefined, warn: () => undefined, error: () => undefined }

function fakeRegistry(): {
  readonly registry: SkillRegistryLike
  readonly skills: Map<string, SkillRegistrationLike>
} {
  const skills = new Map<string, SkillRegistrationLike>()
  const registry: SkillRegistryLike = {
    register(skill) {
      skills.set(skill.name, skill)
      return () => {
        if (skills.get(skill.name) === skill) skills.delete(skill.name)
      }
    },
    list() {
      return Promise.resolve([...skills.keys()].map((name) => ({ name })))
    },
  }
  return { registry, skills }
}

describe('flow-* 技能按配置注册', () => {
  it('开启 autoWorktree 时替换 flow-impl 与 flow-fix 的正文', () => {
    const off = flowSkillDefinitions(false)
    const on = flowSkillDefinitions(true)

    expect(on.map((skill) => skill.name)).toEqual(off.map((skill) => skill.name))
    expect(on.find((skill) => skill.name === FLOW.impl)?.content).toBe(buildFlowImpl(true).content)
    expect(off.find((skill) => skill.name === FLOW.impl)?.content).toBe(
      buildFlowImpl(false).content,
    )
    expect(on.find((skill) => skill.name === FLOW.fix)?.content).toBe(buildFlowFix(true).content)
    expect(off.find((skill) => skill.name === FLOW.fix)?.content).toBe(buildFlowFix(false).content)
    expect(on.find((skill) => skill.name === FLOW.toSpec)).toEqual(
      off.find((skill) => skill.name === FLOW.toSpec),
    )
  })

  it('注册时按 autoWorktree 选择 flow-impl 与 flow-fix 正文，并在释放时注销', () => {
    const { registry, skills } = fakeRegistry()
    const dispose = registerFlowSkills(registry, logger, { autoWorktree: true })

    expect(skills.get(FLOW.impl)?.content).toBe(buildFlowImpl(true).content)
    expect(skills.get(FLOW.fix)?.content).toBe(buildFlowFix(true).content)
    expect(skills.get(FLOW.toSpec)).toEqual(flowToSpec)
    dispose()
    expect(skills.size).toBe(0)
  })

  it('未开启时注册默认的 flow-impl 与 flow-fix 正文', () => {
    const { registry, skills } = fakeRegistry()
    registerFlowSkills(registry, logger)

    expect(skills.get(FLOW.impl)?.content).toBe(buildFlowImpl(false).content)
    expect(skills.get(FLOW.fix)?.content).toBe(buildFlowFix(false).content)
  })
})
