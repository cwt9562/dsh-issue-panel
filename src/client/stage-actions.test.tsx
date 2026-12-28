import * as React from 'react'

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FLOW } from '../protocol/workflow.ts'
import { localIssue, makeDerived } from './issue-test-support.ts'
import { StageActions } from './stage-actions.tsx'

afterEach(cleanup)

describe('StageActions', () => {
  it('本地验收在面板对话框里输入可选备注，确认后提交 accept', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('awaiting-acceptance'))
    render(<StageActions item={item} run={run} />)

    fireEvent.click(screen.getByRole('button', { name: '验收通过' }))
    const dialog = screen.getByRole('dialog', { name: '验收通过' })
    expect(within(dialog).getByText('确认记录这次验收通过？')).toBeTruthy()
    fireEvent.change(within(dialog).getByLabelText('验收备注（可选）'), {
      target: { value: '  已重跑关键路径  ' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: '验收通过' }))

    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('accept', { body: '已重跑关键路径' })
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('本地打回的确认按钮在原因填写前禁用，填写后才提交', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('awaiting-acceptance'))
    render(<StageActions item={item} run={run} />)

    fireEvent.click(screen.getByRole('button', { name: '打回' }))
    const dialog = screen.getByRole('dialog', { name: '打回验收' })
    const confirm = within(dialog).getByRole<HTMLButtonElement>('button', { name: '确认打回' })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText('打回原因（必填）'), {
      target: { value: '  缺少截图  ' },
    })
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)

    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('reject', { body: '缺少截图' })
    })
  })

  it('本地关票先弹确认，取消后不调用写操作', () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('closing', { primarySkill: FLOW.close }))
    render(<StageActions item={item} run={run} />)

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    const dialog = screen.getByRole('dialog', { name: '关票' })
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  it('按 Escape 关闭对话框', () => {
    const item = localIssue(makeDerived('closing'))
    render(<StageActions item={item} run={vi.fn(() => Promise.resolve(true))} />)

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    fireEvent.keyDown(screen.getByLabelText('关票说明（可选）'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
