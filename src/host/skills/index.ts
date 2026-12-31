import { FLOW } from '../../protocol/workflow.ts'
import type { DshLogger, SkillRegistrationLike, SkillRegistryLike } from '../dsh-types.ts'
import { flowAnything } from './flow-anything.ts'
import { flowAssign } from './flow-assign.ts'
import { flowClose } from './flow-close.ts'
import { buildFlowFix, flowFix } from './flow-fix.ts'
import { flowGuide } from './flow-guide.ts'
import { buildFlowImpl, flowImpl } from './flow-impl.ts'
import { flowSetup } from './flow-setup.ts'
import { flowToIssue } from './flow-to-issue.ts'
import { flowToSpec } from './flow-to-spec.ts'
import { flowToTickets } from './flow-to-tickets.ts'
import { flowTriageGrill } from './flow-triage-grill.ts'
import { flowVerify } from './flow-verify.ts'

export const FLOW_SKILL_DEFINITIONS: readonly SkillRegistrationLike[] = [
  flowToIssue,
  flowTriageGrill,
  flowFix,
  flowToSpec,
  flowToTickets,
  flowAssign,
  flowImpl,
  flowVerify,
  flowClose,
  flowSetup,
  flowGuide,
  flowAnything,
]

/** 按插件配置生成技能列表；autoWorktree 开启时替换 flow-impl 与 flow-fix 的正文。 */
export function flowSkillDefinitions(autoWorktree: boolean): readonly SkillRegistrationLike[] {
  if (!autoWorktree) return FLOW_SKILL_DEFINITIONS
  return FLOW_SKILL_DEFINITIONS.map((skill) => {
    if (skill.name === FLOW.impl) return buildFlowImpl(true)
    if (skill.name === FLOW.fix) return buildFlowFix(true)
    return skill
  })
}

export interface FlowSkillRegistrationOptions {
  readonly autoWorktree?: boolean
}

/** 把全部 flow-* 技能注册到 DSH；单个失败不挡住其它。 */
export function registerFlowSkills(
  registry: SkillRegistryLike,
  logger: DshLogger,
  options: FlowSkillRegistrationOptions = {},
): () => void {
  const disposers: (() => void)[] = []
  for (const skill of flowSkillDefinitions(options.autoWorktree === true)) {
    try {
      disposers.push(registry.register(skill))
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      logger.error('%s %s', `${skill.name} 注册失败：`, reason)
    }
  }
  return () => {
    for (const dispose of disposers) dispose()
  }
}
