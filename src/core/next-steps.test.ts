import { describe, expect, it } from 'vitest'

import {
  EMPTY_NEXT_STEPS_STATE,
  applyNextStepsEvent,
  parseNextSteps,
  type NextStepsState,
} from './next-steps.ts'

function fenced(json: string): string {
  return ['收尾说明。', '', '```dip-next-steps', json, '```', ''].join('\n')
}

function assistantEvent(text: string): { type: string; data: unknown } {
  return {
    type: 'assistant/message',
    data: { message: { role: 'assistant', content: [{ type: 'text', text }] } },
  }
}

const USER = { type: 'user/message', data: { content: [{ type: 'text', text: '下一步' }] } }

describe('parseNextSteps', () => {
  it('解析最后一个 dip-next-steps 块里的建议，并忽略其它代码块', () => {
    const text = [
      '```ts',
      'const x = 1',
      '```',
      '',
      '```dip-next-steps',
      JSON.stringify({ suggestions: [{ label: '旧建议', prompt: '/old' }] }),
      '```',
      '',
      '```dip-next-steps',
      JSON.stringify({
        suggestions: [
          { label: ' 去定票 ', prompt: ' /flow-to-spec #20 ' },
          { label: '聊聊', prompt: '聊聊 #20' },
        ],
      }),
      '```',
    ].join('\n')

    expect(parseNextSteps(text)).toEqual([
      { label: '去定票', prompt: '/flow-to-spec #20' },
      { label: '聊聊', prompt: '聊聊 #20' },
    ])
  })

  it('没有建议块或 JSON 非法时返回 null', () => {
    expect(parseNextSteps('下一步可以 /flow-to-spec。')).toBeNull()
    expect(parseNextSteps(fenced('{not json'))).toBeNull()
    expect(parseNextSteps(fenced(JSON.stringify({ suggestions: 'nope' })))).toBeNull()
  })

  it('丢弃非法项、超过 4 条只取前 4 条', () => {
    const suggestions = [
      { label: '', prompt: '/a' },
      { label: '一', prompt: '/a' },
      { label: '二', prompt: '/b' },
      { label: '三', prompt: '/c' },
      { label: '四', prompt: '/d' },
      { label: '五', prompt: '/e' },
      { label: '太长'.repeat(30), prompt: '/f' },
      { label: '缺 prompt' },
    ]
    expect(parseNextSteps(fenced(JSON.stringify({ suggestions })))).toEqual([
      { label: '一', prompt: '/a' },
      { label: '二', prompt: '/b' },
      { label: '三', prompt: '/c' },
      { label: '四', prompt: '/d' },
    ])
  })
})

describe('applyNextStepsEvent', () => {
  const SUGGEST: NextStepsState = {
    current: { suggestions: [{ label: '去定票', prompt: '/flow-to-spec #20' }] },
  }

  it('assistant 收尾消息带建议块时更新，后续 user 消息清空', () => {
    const withBlock = applyNextStepsEvent(
      EMPTY_NEXT_STEPS_STATE,
      assistantEvent(
        fenced(JSON.stringify({ suggestions: [{ label: '去定票', prompt: '/flow-to-spec #20' }] })),
      ),
    )
    expect(withBlock).toEqual(SUGGEST)
    expect(applyNextStepsEvent(withBlock, USER)).toEqual(EMPTY_NEXT_STEPS_STATE)
  })

  it('assistant 消息没有建议块时清空，无关事件保持同一引用', () => {
    expect(applyNextStepsEvent(SUGGEST, assistantEvent('普通回答'))).toEqual(EMPTY_NEXT_STEPS_STATE)
    expect(applyNextStepsEvent(SUGGEST, { type: 'turn/end', data: {} })).toBe(SUGGEST)
    expect(applyNextStepsEvent(EMPTY_NEXT_STEPS_STATE, { type: 'turn/end', data: {} })).toBe(
      EMPTY_NEXT_STEPS_STATE,
    )
    expect(applyNextStepsEvent(EMPTY_NEXT_STEPS_STATE, USER)).toBe(EMPTY_NEXT_STEPS_STATE)
  })

  it('只取 assistant 文本块，忽略 reasoning 与 tool-call', () => {
    const text = fenced(
      JSON.stringify({ suggestions: [{ label: '去实现', prompt: '/flow-impl #20' }] }),
    )
    const state = applyNextStepsEvent(EMPTY_NEXT_STEPS_STATE, {
      type: 'assistant/message',
      data: {
        message: {
          content: [
            {
              type: 'reasoning',
              text: '```dip-next-steps\n{"suggestions":[{"label":"假","prompt":"/fake"}]}\n```',
            },
            { type: 'text', text },
            { type: 'tool-call', name: 'bash' },
          ],
        },
      },
    })
    expect(state).toEqual({
      current: { suggestions: [{ label: '去实现', prompt: '/flow-impl #20' }] },
    })
  })
})
