import * as React from 'react'

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CHAT_ACTION, FLOW } from '../protocol/workflow.ts'
import { githubIssue, makeDerived } from './issue-test-support.ts'
import { QuickButton } from './quick-button.tsx'

afterEach(cleanup)

describe('QuickButton', () => {
  it('正面点击用主推 skill 开新会话，只预填提示词', () => {
    const onStart = vi.fn()
    const item = githubIssue({
      title: '修复登录',
      derived: makeDerived('ready', {
        primarySkill: FLOW.impl,
        skillOptions: [FLOW.impl, FLOW.toSpec],
      }),
    })
    render(<QuickButton item={item} canStartSession onStartSession={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: '实现' }))

    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onStart).toHaveBeenCalledWith('/flow-impl #42「修复登录」')
  })

  it('下拉里 聊聊 置顶，阶段技能匹配，阻塞的开工技能禁用', () => {
    const onStart = vi.fn()
    const item = githubIssue({
      title: '修复登录',
      derived: makeDerived('ready', {
        primarySkill: CHAT_ACTION,
        skillOptions: [FLOW.impl, FLOW.toSpec],
        disabledSkills: [FLOW.impl],
        blocked: true,
      }),
    })
    render(<QuickButton item={item} canStartSession onStartSession={onStart} />)

    fireEvent.click(screen.getByRole('button', { name: '选择技能' }))
    const menu = screen.getByRole('menu')
    const items = within(menu).getAllByRole<HTMLButtonElement>('menuitem')

    expect(items.map((entry) => entry.textContent)).toEqual([
      '聊聊',
      '实现被阻塞，暂不能开始',
      '定票',
    ])
    expect(items[1]?.disabled).toBe(true)
    expect(items[2]?.disabled).toBe(false)

    const [chat] = items
    if (chat === undefined) throw new Error('聊聊菜单项缺失')
    fireEvent.click(chat)
    expect(onStart).toHaveBeenCalledWith('聊聊 #42「修复登录」')
  })

  it('没有新会话能力时正面与箭头都禁用，点击不产生动作', () => {
    const onStart = vi.fn()
    const item = githubIssue({
      derived: makeDerived('ready', { primarySkill: FLOW.impl }),
    })
    render(<QuickButton item={item} canStartSession={false} onStartSession={onStart} />)

    const main = screen.getByRole<HTMLButtonElement>('button', { name: '实现' })
    const caret = screen.getByRole<HTMLButtonElement>('button', { name: '选择技能' })
    expect(main.disabled).toBe(true)
    expect(caret.disabled).toBe(true)
    expect(main.title).toBe('DSH 没有提供新建会话能力，按钮暂不可用')
    fireEvent.click(main)
    expect(onStart).not.toHaveBeenCalled()
  })

  it('点击菜单外部或按 Escape 会关闭菜单', () => {
    const item = githubIssue({
      derived: makeDerived('ready', { skillOptions: [FLOW.toSpec] }),
    })
    render(<QuickButton item={item} canStartSession onStartSession={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '选择技能' }))
    expect(screen.getByRole('menu')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '选择技能' }))
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('主按钮、下拉箭头和菜单项都带技能图标', () => {
    const item = githubIssue({
      derived: makeDerived('ready', {
        primarySkill: FLOW.impl,
        skillOptions: [FLOW.impl, FLOW.toSpec],
      }),
    })
    render(<QuickButton item={item} canStartSession onStartSession={vi.fn()} />)

    const main = screen.getByRole('button', { name: '实现' })
    const caret = screen.getByRole('button', { name: '选择技能' })
    expect(main.querySelector('svg')?.getAttribute('data-icon')).toBe('code')
    expect(caret.querySelector('svg')?.getAttribute('data-icon')).toBe('chevronDown')

    fireEvent.click(caret)
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(items.map((entry) => entry.querySelector('svg')?.getAttribute('data-icon'))).toEqual([
      'message',
      'code',
      'target',
    ])
  })

  it('flow-fix 作为主推时显示修复与 bug 图标', () => {
    const onStart = vi.fn()
    const item = githubIssue({
      title: '修复登录',
      derived: makeDerived('ready', {
        primarySkill: FLOW.fix,
        skillOptions: [FLOW.fix, 'diagnosing-bugs'],
      }),
    })
    render(<QuickButton item={item} canStartSession onStartSession={onStart} />)

    const main = screen.getByRole('button', { name: '修复' })
    expect(main.querySelector('svg')?.getAttribute('data-icon')).toBe('bug')
    fireEvent.click(main)
    expect(onStart).toHaveBeenCalledWith('/flow-fix #42「修复登录」')

    fireEvent.click(screen.getByRole('button', { name: '选择技能' }))
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(items.map((entry) => entry.textContent)).toEqual(['聊聊', '修复', '诊断'])
    expect(items.map((entry) => entry.querySelector('svg')?.getAttribute('data-icon'))).toEqual([
      'message',
      'bug',
      'bug',
    ])
  })
})
