/**
 * 下一步建议的纯逻辑：从 assistant 文本里解析 dip-next-steps 块，并把已提交会话事件
 * 折叠成“当前有效的建议”。没有建议时 current 为 null；无关事件返回同一引用。
 */
import {
  NEXT_STEPS_LABEL_MAX,
  NEXT_STEPS_LANG,
  NEXT_STEPS_PROMPT_MAX,
  NEXT_STEPS_SUGGESTION_LIMIT,
  type NextStepSuggestion,
  type NextStepsProjectionView,
} from '../protocol/next-steps.ts'

export interface NextStepsState {
  readonly current: NextStepsProjectionView
}

export const EMPTY_NEXT_STEPS_STATE: NextStepsState = { current: null }

/** 只依赖事件类型与数据的会话事件最小形状（DSH SessionEvent 兼容）。 */
export interface NextStepsEvent {
  readonly type: string
  readonly data?: unknown
}

interface Fence {
  readonly lang: string
  readonly code: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** fence 的 info string 取语言词：在第一个非字母数字/_/- 处截断并小写（与 DSH 一致）。 */
function languageWord(info: string): string {
  const match = /^[A-Za-z0-9_-]+/.exec(info.trim())
  return (match?.[0] ?? '').toLowerCase()
}

/** 提取 Markdown 文本里的 fenced code block（支持 ``` 与 ~~~）。 */
export function extractFences(text: string): Fence[] {
  const fences: Fence[] = []
  let open: {
    readonly marker: string
    readonly size: number
    readonly lang: string
    readonly code: string[]
  } | null = null
  for (const raw of text.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (open === null) {
      const start = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (start === null) continue
      const run = start[1] ?? ''
      const info = start[2] ?? ''
      if (run.startsWith('`') && info.includes('`')) continue
      open = { marker: run.charAt(0), size: run.length, lang: languageWord(info), code: [] }
      continue
    }
    const close = new RegExp(`^ {0,3}${open.marker}{${String(open.size)},}\\s*$`)
    if (close.test(line)) {
      fences.push({ lang: open.lang, code: open.code.join('\n') })
      open = null
      continue
    }
    open.code.push(line)
  }
  return fences
}

function readSuggestions(value: unknown): NextStepSuggestion[] {
  if (!isRecord(value) || !Array.isArray(value.suggestions)) return []
  const result: NextStepSuggestion[] = []
  for (const item of value.suggestions) {
    if (result.length >= NEXT_STEPS_SUGGESTION_LIMIT) break
    if (!isRecord(item)) continue
    const label = typeof item.label === 'string' ? item.label.trim() : ''
    const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : ''
    if (label.length === 0 || prompt.length === 0) continue
    if (label.length > NEXT_STEPS_LABEL_MAX || prompt.length > NEXT_STEPS_PROMPT_MAX) continue
    result.push({ label, prompt })
  }
  return result
}

function parseBlock(code: string): NextStepSuggestion[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(code)
  } catch {
    return null
  }
  const suggestions = readSuggestions(parsed)
  return suggestions.length === 0 ? null : suggestions
}

/** 取文本里最后一个 dip-next-steps 块；没有或非法时返回 null。 */
export function parseNextSteps(text: string): NextStepSuggestion[] | null {
  const block = extractFences(text)
    .filter((fence) => fence.lang === NEXT_STEPS_LANG)
    .at(-1)
  return block === undefined ? null : parseBlock(block.code)
}

function assistantText(data: unknown): string | null {
  if (!isRecord(data) || !isRecord(data.message)) return null
  const content = data.message.content
  if (!Array.isArray(content)) return null
  const texts = content.flatMap((block) =>
    isRecord(block) && block.type === 'text' && typeof block.text === 'string' ? [block.text] : [],
  )
  return texts.join('\n')
}

/** 折叠一条已提交事件：assistant 消息更新（无块则清空），user 消息清空，其它事件不变。 */
export function applyNextStepsEvent(state: NextStepsState, event: NextStepsEvent): NextStepsState {
  if (event.type === 'user/message') {
    return state.current === null ? state : EMPTY_NEXT_STEPS_STATE
  }
  if (event.type !== 'assistant/message') return state
  const text = assistantText(event.data)
  const suggestions = text === null ? null : parseNextSteps(text)
  if (suggestions === null) return state.current === null ? state : EMPTY_NEXT_STEPS_STATE
  return { current: { suggestions } }
}
