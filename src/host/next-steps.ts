/** Host 侧下一步建议投影：core 的纯折叠逻辑 + sessionProjections 注册。 */
import {
  EMPTY_NEXT_STEPS_STATE,
  applyNextStepsEvent,
  type NextStepsState,
} from '../core/next-steps.ts'
import { NEXT_STEPS_PROJECTION_KEY, type NextStepsProjectionView } from '../protocol/next-steps.ts'
import type { DshLogger } from './dsh-types.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseView(value: unknown): NextStepsProjectionView {
  if (value === null) return null
  if (!isRecord(value) || !Array.isArray(value.suggestions)) {
    throw new Error('下一步建议视图格式不正确')
  }
  const suggestions = value.suggestions.map((item: unknown) => {
    if (!isRecord(item) || typeof item.label !== 'string' || typeof item.prompt !== 'string') {
      throw new Error('下一步建议格式不正确')
    }
    return { label: item.label, prompt: item.prompt }
  })
  return { suggestions }
}

function parseState(value: unknown): NextStepsState {
  if (!isRecord(value) || !('current' in value)) {
    throw new Error('下一步建议状态格式不正确')
  }
  return { current: parseView(value.current) }
}

/** DSH 只在持久化回放与视图发布时调用 schema.parse；这里给最小兼容形状，不引入依赖。 */
export const nextStepsViewSchema = { parse: parseView }
const nextStepsStateSchema = { parse: parseState }

/** 注册给 DSH sessionProjections 的正式定义；字段与 ProjectionDefinition 对齐。 */
export const nextStepsProjectionDefinition = {
  key: NEXT_STEPS_PROJECTION_KEY,
  stateVersion: 1,
  stateSchema: nextStepsStateSchema,
  init: (): NextStepsState => EMPTY_NEXT_STEPS_STATE,
  apply: (
    state: NextStepsState,
    event: Parameters<typeof applyNextStepsEvent>[1],
  ): NextStepsState => applyNextStepsEvent(state, event),
  wire: {
    viewSchema: nextStepsViewSchema,
    view: (state: NextStepsState): NextStepsProjectionView => state.current,
  },
}

/** 只声明插件实际调用的 sessionProjections 成员。 */
export interface SessionProjectionsLike {
  register(definition: unknown): Promise<unknown>
}

export function readSessionProjections(value: unknown): SessionProjectionsLike | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  if (!('register' in value) || typeof value.register !== 'function') return undefined
  return value as unknown as SessionProjectionsLike
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 注册投影；失败只告警，不影响插件其余能力。 */
export function registerNextStepsProjection(
  service: SessionProjectionsLike,
  logger: DshLogger,
): void {
  let pending: Promise<unknown>
  try {
    pending = service.register(nextStepsProjectionDefinition)
  } catch (error) {
    logger.warn('%s %s', '下一步建议投影注册失败：', reasonOf(error))
    return
  }
  void pending.catch((error: unknown) => {
    logger.warn('%s %s', '下一步建议投影注册失败：', reasonOf(error))
  })
}
