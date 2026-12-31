import type { SkillRegistrationLike } from '../dsh-types.ts'
import { NEXT_STEPS_CONVENTION } from './next-steps-convention.ts'

/** 所有 flow-* 技能共用的用户提问等待规则，防止有限超时后用 pending 继续流程。 */
const ASK_WAIT_RULE = [
  '## 向用户提问时必须无限等待',
  '',
  '流程中通过提问工具向用户提出的所有问题都必须无限等待，不能设置有限超时：',
  '',
  '- 提问工具的 schema 没有 `timeout` 参数（默认阻塞模式）时，按正常方式调用，不传 `timeout` 参数。',
  '- 提问工具的 schema 提供 `timeout` 参数（timed 模式）时，必须传 `timeout: -1`；不要省略后使用默认 120 秒，也不要传任何有限秒数。',
  '- 未收到用户的真实回答前，不得执行依赖该回答的下一步（例如建票、确认规格、拆票、指派、合入或关票）。',
  '- 调用返回 `pending` 不是用户回答、同意或跳过；收到 `pending` 时停止推进，等待用户针对原问题的真实回复后再继续。',
].join('\n')

/** 所有 flow-* 运行时技能的公共外壳：先追加提问等待规则，再追加下一步建议块约定。 */
export function defineSkill(
  name: string,
  description: string,
  content: string,
): SkillRegistrationLike {
  return {
    name,
    description,
    content: `${content.trimEnd()}\n\n${ASK_WAIT_RULE}\n\n${NEXT_STEPS_CONVENTION}`,
    source: 'runtime',
  }
}
