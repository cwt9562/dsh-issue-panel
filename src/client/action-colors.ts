/** 动作按钮与状态标签共用的类别色：状态用深色字 + 同色浅底，按钮用白字 + 同色实底。 */
import { CHAT_ACTION, FLOW } from '../protocol/workflow.ts'

export type ActionCategory = 'plan' | 'impl' | 'verify' | 'neutral'

export interface ActionPalette {
  readonly accent: string
  readonly hover: string
}

export const ACTION_PALETTES: Readonly<Record<ActionCategory, ActionPalette>> = {
  plan: { accent: '#6d28d9', hover: '#5b21b6' },
  impl: { accent: '#1d4ed8', hover: '#1e40af' },
  verify: { accent: '#0f766e', hover: '#115e59' },
  neutral: { accent: '#475569', hover: '#334155' },
}

const VERIFY_SKILLS: ReadonlySet<string> = new Set([FLOW.verify, FLOW.close, 'code-review'])
const NEUTRAL_SKILLS: ReadonlySet<string> = new Set([
  CHAT_ACTION,
  FLOW.setup,
  FLOW.guide,
  FLOW.anything,
])

export function actionCategory(skill: string): ActionCategory {
  if (skill === FLOW.impl || skill === FLOW.fix) return 'impl'
  if (VERIFY_SKILLS.has(skill)) return 'verify'
  if (NEUTRAL_SKILLS.has(skill)) return 'neutral'
  return 'plan'
}
