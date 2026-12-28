import type { SkillRegistrationLike } from '../dsh-types.ts'

/** 所有 flow-* 运行时技能的公共外壳。 */
export function defineSkill(
  name: string,
  description: string,
  content: string,
): SkillRegistrationLike {
  return { name, description, content, source: 'runtime' }
}
