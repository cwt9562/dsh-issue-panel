import * as React from 'react'

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NEXT_STEPS_PROJECTION_KEY } from '../protocol/next-steps.ts'
import { M } from './messages.ts'
import { NextStepsStrip } from './next-steps-strip.tsx'

afterEach(cleanup)

const VIEW = {
  suggestions: [
    { label: '去定票', prompt: '/flow-to-spec #20' },
    { label: '继续聊聊', prompt: '聊聊 #20' },
  ],
}

interface InputState {
  readonly draft: string
  readonly phase: string
}

function hooks(view: unknown, input: InputState) {
  return {
    useProjection: vi.fn((key: string): unknown =>
      key === NEXT_STEPS_PROJECTION_KEY ? view : undefined,
    ),
    useInput: vi.fn((selector: (state: InputState) => unknown): unknown => selector(input)),
  }
}

describe('NextStepsStrip', () => {
  it('显示建议按钮，第一条是主推项，并用会话投影 key 读取', () => {
    const { useProjection, useInput } = hooks(VIEW, { draft: '', phase: 'plain' })
    const actions = { setDraft: vi.fn(), submit: vi.fn() }
    render(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )

    expect(useProjection).toHaveBeenCalledWith(NEXT_STEPS_PROJECTION_KEY)
    const group = screen.getByRole('group', { name: '下一步建议' })
    const buttons = within(group).getAllByRole<HTMLButtonElement>('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['去定票', '继续聊聊', '×'])
    expect(buttons[0]?.getAttribute('data-primary')).toBe('true')
    expect(buttons[1]?.getAttribute('data-primary')).toBeNull()
    expect(buttons[0]?.title).toBe('/flow-to-spec #20')
  })

  it('渲染悬浮行动条的引导区与推荐徽标，装饰图标对辅助技术隐藏', () => {
    const { useProjection, useInput } = hooks(VIEW, { draft: '', phase: 'plain' })
    const actions = { setDraft: vi.fn(), submit: vi.fn() }
    render(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )

    const group = screen.getByRole('group', { name: M.nextSteps.title })
    expect(within(group).getByText(M.nextSteps.kicker)).toBeTruthy()
    expect(within(group).getByText(M.nextSteps.recommended)).toBeTruthy()
    const primary = within(group).getByRole('button', { name: '去定票' })
    expect(primary.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(group.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2)
  })

  it('支持 4 条建议：首条为主按钮，其余按顺序作为次要按钮', () => {
    const view = {
      suggestions: [
        { label: '去定票', prompt: '/flow-to-spec #20' },
        { label: '先拆票', prompt: '/flow-to-tickets #20' },
        { label: '继续聊聊', prompt: '聊聊 #20' },
        { label: '先停下', prompt: '先停下' },
      ],
    }
    const { useProjection, useInput } = hooks(view, { draft: '', phase: 'plain' })
    const actions = { setDraft: vi.fn(), submit: vi.fn() }
    render(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )

    const group = screen.getByRole('group', { name: M.nextSteps.title })
    const buttons = within(group).getAllByRole<HTMLButtonElement>('button')
    expect(buttons.map((button) => button.textContent)).toEqual([
      '去定票',
      '先拆票',
      '继续聊聊',
      '先停下',
      '×',
    ])
    expect(buttons.map((button) => button.getAttribute('data-primary'))).toEqual([
      'true',
      null,
      null,
      null,
      null,
    ])
  })

  it('点击建议先写入 prompt 再提交，不触发收起', () => {
    const { useProjection, useInput } = hooks(VIEW, { draft: '', phase: 'plain' })
    const calls: string[] = []
    const actions = {
      setDraft: (text: string) => {
        calls.push(`set:${text}`)
      },
      submit: () => {
        calls.push('submit')
      },
    }
    render(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )

    fireEvent.click(screen.getByRole('button', { name: '去定票' }))
    expect(calls).toEqual(['set:/flow-to-spec #20', 'submit'])
  })

  it('点了 × 后这组建议收起，不发送任何内容', () => {
    const { useProjection, useInput } = hooks(VIEW, { draft: '', phase: 'plain' })
    const actions = { setDraft: vi.fn(), submit: vi.fn() }
    const { rerender } = render(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )

    fireEvent.click(screen.getByRole('button', { name: '收起建议' }))
    expect(screen.queryByRole('group')).toBeNull()
    expect(actions.setDraft).not.toHaveBeenCalled()
    expect(actions.submit).not.toHaveBeenCalled()

    rerender(
      <NextStepsStrip useProjection={useProjection} useInput={useInput} inputActions={actions} />,
    )
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('没有建议、格式非法、有草稿或输入阶段不是 plain 时不显示', () => {
    const cases: readonly { view: unknown; input: InputState }[] = [
      { view: null, input: { draft: '', phase: 'plain' } },
      { view: undefined, input: { draft: '', phase: 'plain' } },
      { view: { suggestions: [] }, input: { draft: '', phase: 'plain' } },
      { view: { suggestions: [{ label: '缺 prompt' }] }, input: { draft: '', phase: 'plain' } },
      { view: 'bad', input: { draft: '', phase: 'plain' } },
      { view: VIEW, input: { draft: '/flow', phase: 'plain' } },
      { view: VIEW, input: { draft: '', phase: 'sending' } },
    ]
    for (const entry of cases) {
      const { useProjection, useInput } = hooks(entry.view, entry.input)
      render(
        <NextStepsStrip
          useProjection={useProjection}
          useInput={useInput}
          inputActions={{ setDraft: vi.fn(), submit: vi.fn() }}
        />,
      )
      expect(screen.queryByRole('group')).toBeNull()
      cleanup()
    }
  })

  it('标准 props 缺失时不显示也不抛错', () => {
    render(<NextStepsStrip />)
    expect(screen.queryByRole('group')).toBeNull()
  })
})
