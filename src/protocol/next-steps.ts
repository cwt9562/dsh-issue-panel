/** flow-* 收尾时的下一步建议：Host、Client 与 core 共用的名字与形状。 */

/** 建议块在 Chat 里的 fence 语言名，也是 Client 隐藏层的 key。 */
export const NEXT_STEPS_LANG = 'dip-next-steps'

/** 会话投影的 key：Host 注册、Client 用 useProjection 读取。 */
export const NEXT_STEPS_PROJECTION_KEY = 'issuePanelNextSteps'

export const NEXT_STEPS_SUGGESTION_LIMIT = 4
export const NEXT_STEPS_LABEL_MAX = 40
export const NEXT_STEPS_PROMPT_MAX = 2000

/** 一条可点击的下一步建议。 */
export interface NextStepSuggestion {
  readonly label: string
  readonly prompt: string
}

/** 会话当前有效的建议；投影视图为 null 表示没有。 */
export interface NextStepsView {
  readonly suggestions: readonly NextStepSuggestion[]
}

export type NextStepsProjectionView = NextStepsView | null

/** 插件注册的会话投影 key 需要在 Client 侧声明；本仓库不依赖 DSH 的类型包，只做本地最小声明。 */
