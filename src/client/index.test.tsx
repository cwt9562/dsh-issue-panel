import * as React from 'react'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NEXT_STEPS_LANG } from '../protocol/next-steps.ts'
import { apply } from './index.tsx'

afterEach(cleanup)

interface Registration {
  readonly options: Record<string, unknown>
  readonly component: React.ComponentType | null
}

function setupContext(withSlots = true): {
  readonly ctx: Parameters<typeof apply>[0]
  readonly registrations: Registration[]
} {
  const registrations: Registration[] = []
  const slots = {
    inject: (_name: string, factory: () => () => void): (() => void) => factory(),
    register: (options: Record<string, unknown>, component: React.ComponentType): (() => void) => {
      registrations.push({ options, component })
      return () => undefined
    },
  }
  const tabs = {
    register: (definition: Record<string, unknown>): (() => void) => {
      registrations.push({ options: { name: 'sidebarRightTabs', ...definition }, component: null })
      return () => undefined
    },
  }
  const scope = {
    get: (name: string): unknown => {
      if (name === 'slots') return withSlots ? slots : undefined
      if (name === 'sidebarRightTabs') return tabs
      return undefined
    },
    inject: (): void => undefined,
    effect: (setup: () => () => void): void => {
      setup()
    },
  }
  const ctx = {
    get: (): unknown => undefined,
    inject: (_deps: readonly string[], callback: (inner: typeof scope) => unknown): unknown =>
      callback(scope),
    effect: (setup: () => () => void): (() => void) => setup(),
  }
  return { ctx, registrations }
}

function optionsNamed(
  registrations: readonly Registration[],
  name: string,
): Record<string, unknown>[] {
  return registrations.filter((entry) => entry.options.name === name).map((entry) => entry.options)
}

describe('客户端入口的下一步建议注册', () => {
  it('注册隐藏 fence 层与输入框上方建议条，原有页签注册保留', () => {
    const { ctx, registrations } = setupContext()
    apply(ctx)

    expect(optionsNamed(registrations, 'conversation.input.dock')).toEqual([
      { name: 'conversation.input.dock', id: 'issue-panel.next-steps', order: 15 },
    ])
    expect(optionsNamed(registrations, 'conversation.chat.markdown.fence')).toEqual([
      {
        name: 'conversation.chat.markdown.fence',
        id: 'issue-panel.hide-next-steps',
        key: NEXT_STEPS_LANG,
      },
    ])
    expect(optionsNamed(registrations, 'sidebar.right.pane.tab')).toHaveLength(1)
    expect(optionsNamed(registrations, 'sidebar.right.pane.tab.title')).toHaveLength(1)
  })

  it('fence 隐藏层不渲染任何内容', () => {
    const { ctx, registrations } = setupContext()
    apply(ctx)
    const entry = registrations.find(
      (candidate) => candidate.options.name === 'conversation.chat.markdown.fence',
    )
    const Fence = entry?.component
    if (Fence === null || Fence === undefined) throw new Error('fence 层未注册')
    const { container } = render(<Fence />)
    expect(container.innerHTML).toBe('')
  })

  it('slots 缺失时提示并跳过建议条注册，不抛错', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { ctx, registrations } = setupContext(false)
    expect(() => {
      apply(ctx)
    }).not.toThrow()
    expect(registrations).toEqual([])
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
