import { describe, expect, it, vi } from 'vitest'

import { EMPTY_NEXT_STEPS_STATE } from '../core/next-steps.ts'
import { NEXT_STEPS_PROJECTION_KEY } from '../protocol/next-steps.ts'
import {
  nextStepsProjectionDefinition as definition,
  readSessionProjections,
  registerNextStepsProjection,
  type SessionProjectionsLike,
} from './next-steps.ts'

const SUGGESTIONS = [{ label: '去定票', prompt: '/flow-to-spec #20' }]
const WITH_SUGGESTIONS = { current: { suggestions: SUGGESTIONS } }

function logger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
}

describe('下一步建议投影定义', () => {
  it('注册 key 稳定，状态与视图 schema 接受建议和 null', () => {
    expect(definition.key).toBe(NEXT_STEPS_PROJECTION_KEY)
    expect(definition.init()).toEqual(EMPTY_NEXT_STEPS_STATE)
    expect(definition.stateSchema.parse(WITH_SUGGESTIONS)).toEqual(WITH_SUGGESTIONS)
    expect(definition.stateSchema.parse(EMPTY_NEXT_STEPS_STATE)).toEqual(EMPTY_NEXT_STEPS_STATE)
    expect(definition.wire.viewSchema.parse(null)).toBeNull()
    expect(definition.wire.viewSchema.parse({ suggestions: SUGGESTIONS })).toEqual({
      suggestions: SUGGESTIONS,
    })
    expect(() => definition.wire.viewSchema.parse({ suggestions: [{ label: 'x' }] })).toThrow()
  })

  it('apply 只由 assistant / user 消息驱动，view 返回当前建议', () => {
    const withBlock = definition.apply(EMPTY_NEXT_STEPS_STATE, {
      type: 'assistant/message',
      data: {
        message: {
          content: [
            {
              type: 'text',
              text: '```dip-next-steps\n{"suggestions":[{"label":"去定票","prompt":"/flow-to-spec #20"}]}\n```',
            },
          ],
        },
      },
    })
    expect(definition.wire.view(withBlock)).toEqual({ suggestions: SUGGESTIONS })
    expect(definition.wire.view(withBlock)).toBe(definition.wire.view(withBlock))
    const afterUser = definition.apply(withBlock, { type: 'user/message', data: {} })
    expect(definition.wire.view(afterUser)).toBeNull()
    expect(definition.apply(afterUser, { type: 'turn/end', data: {} })).toBe(afterUser)
  })
})

describe('registerNextStepsProjection', () => {
  it('调用 sessionProjections.register 注册定义', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    const service: SessionProjectionsLike = { register }
    const log = logger()
    registerNextStepsProjection(service, log)
    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith(definition)
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('注册失败只告警，不抛出', async () => {
    const log = logger()
    registerNextStepsProjection({ register: () => Promise.reject(new Error('boom')) }, log)
    await Promise.resolve()
    expect(log.warn).toHaveBeenCalled()
    expect(String(log.warn.mock.calls[0]?.[2])).toContain('boom')
    const throwing: SessionProjectionsLike = {
      register: () => {
        throw new Error('sync boom')
      },
    }
    expect(() => {
      registerNextStepsProjection(throwing, log)
    }).not.toThrow()
    expect(log.warn).toHaveBeenCalledTimes(2)
  })

  it('readSessionProjections 只接受带 register 的对象', () => {
    expect(readSessionProjections(undefined)).toBeUndefined()
    expect(readSessionProjections({})).toBeUndefined()
    const service = { register: () => Promise.resolve(undefined) }
    expect(readSessionProjections(service)).toBe(service)
  })
})
