import type { DshLogger, SkillRegistryLike } from '../dsh-types.ts'
import { flowAnything } from './flow-anything.ts'
import { flowAssign } from './flow-assign.ts'
import { flowClose } from './flow-close.ts'
import { flowGuide } from './flow-guide.ts'
import { flowImpl } from './flow-impl.ts'
import { flowSetup } from './flow-setup.ts'
import { flowToIssue } from './flow-to-issue.ts'
import { flowToSpec } from './flow-to-spec.ts'
import { flowToTickets } from './flow-to-tickets.ts'
import { flowTriageGrill } from './flow-triage-grill.ts'
import { flowVerify } from './flow-verify.ts'

export const FLOW_SKILL_DEFINITIONS = [
  flowToIssue,
  flowTriageGrill,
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

/** 把全部 flow-* 技能注册到 DSH；单个失败不挡住其它。 */
export function registerFlowSkills(registry: SkillRegistryLike, logger: DshLogger): () => void {
  const disposers: (() => void)[] = []
  for (const skill of FLOW_SKILL_DEFINITIONS) {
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
