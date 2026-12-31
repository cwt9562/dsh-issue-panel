import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { FLOW_SKILL_DEFINITIONS } from './index.ts'

const ROOT = resolve(import.meta.dirname, '../../..')
const WORKFLOW_DOC = readFileSync(resolve(ROOT, 'docs/agents/workflow.md'), 'utf8')
const WORKFLOW_GENERATION_SECTION = (() => {
  const setup = FLOW_SKILL_DEFINITIONS.find((skill) => skill.name === 'flow-setup')
  const content = setup?.content ?? ''
  const start = content.indexOf('### docs/agents/workflow.md')
  const end = content.indexOf('### docs/agents/issue-tracker.md')
  return start >= 0 && end > start ? content.slice(start, end) : ''
})()

function expectInfiniteWaitRule(text: string): void {
  expect(text).toMatch(/无限等待|wait indefinitely|waits indefinitely/i)
  expect(text).toMatch(/timeout\s*:\s*-1/)
  expect(text).toMatch(/(?:没有|无|no)\s*`?timeout`?\s*(?:参数|parameter)/i)
  expect(text).toMatch(/(?:不传|do not pass|don't pass)\s+(?:a\s+)?`?timeout`?/i)
  expect(text).toMatch(/pending/i)
  expect(text).toMatch(/不是[^。\n]{0,20}(?:回答|同意|跳过)|not an answer|not[^.\n]{0,30}approval/i)
  expect(text).toMatch(/真实回答|real reply|user replies|user's real/i)
  expect(text).toMatch(
    /pending[\s\S]{0,200}?(?:停止推进|停止|stop)[\s\S]{0,80}?(?:等待|wait)[\s\S]{0,80}?(?:真实回复|真实回答|real reply)/i,
  )
  expect(text).toMatch(
    /未收到[^。\n]*真实回答前[^。\n]*(?:不得|不能|不要|禁止)[^。\n]*(?:执行|继续|推进|下一步)|Do not perform[\s\S]{0,320}until\s+the\s+user\s+(?:replies|answers)/i,
  )
  expect(text).not.toMatch(
    /pending[^。\n]{0,60}(?<![不未])(?:可以|允许)[^。\n]{0,20}(?:继续|推进)|pending[^.\n]{0,60}\b(?:may|can)\s+(?:continue|proceed)/i,
  )
  expect(text).not.toMatch(
    /未收到[^。\n]*真实回答前[^。\n]*(?<![不未])(?:可以|允许)[^。\n]*(?:执行|继续|推进)/,
  )
  expect(text).not.toMatch(/timeout\s*:\s*(?!-1\b)[1-9]\d*/)
}

describe('flow-* 技能向用户提问时的等待约定', () => {
  it('全部 12 个 flow-* 技能都要求通过提问工具提问时无限等待', () => {
    expect(FLOW_SKILL_DEFINITIONS.map((skill) => skill.name)).toEqual([
      'flow-to-issue',
      'flow-triage-grill',
      'flow-fix',
      'flow-to-spec',
      'flow-to-tickets',
      'flow-assign',
      'flow-impl',
      'flow-verify',
      'flow-close',
      'flow-setup',
      'flow-guide',
      'flow-anything',
    ])

    for (const skill of FLOW_SKILL_DEFINITIONS) {
      expectInfiniteWaitRule(skill.content)
    }
  })

  it('流程文档写明提问必须无限等待的同一约定', () => {
    expectInfiniteWaitRule(WORKFLOW_DOC)
  })

  it('flow-setup 要求新工作区的流程文档写明无限等待约定', () => {
    expect(WORKFLOW_GENERATION_SECTION).not.toBe('')
    expectInfiniteWaitRule(WORKFLOW_GENERATION_SECTION)
  })
})
