/** 快捷按钮注入新会话的提示词。只带 skill 手势、工单引用和标题。 */
import { CHAT_ACTION, FLOW, type IssueView } from '../protocol/workflow.ts'
import { M } from './messages.ts'

export function promptRef(item: IssueView): string {
  if (item.source === 'local' && item.key.startsWith('local:'))
    return item.key.slice('local:'.length)
  return item.ref
}

export function sessionPrompt(skill: string, item: IssueView): string {
  const ref = promptRef(item)
  if (skill === CHAT_ACTION) return M.prompt.chat(ref, item.title)
  return M.prompt.skill(skill, ref, item.title)
}

export const REGISTER_PROMPT = M.prompt.register

export function registerPrompt(): string {
  return `/${FLOW.toIssue}`
}
