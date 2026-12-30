import * as React from 'react'

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FLOW, type IssueView, type WorkflowSnapshot } from '../protocol/workflow.ts'
import { localIssue, makeDerived, panelSnapshot } from './issue-test-support.ts'
import { StageActions } from './stage-actions.tsx'

afterEach(cleanup)

function fresh(item: IssueView): () => Promise<WorkflowSnapshot> {
  return () => Promise.resolve(panelSnapshot([item]))
}

describe('StageActions', () => {
  it('本地验收在面板对话框里输入可选备注，确认后提交 accept', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('awaiting-acceptance'))
    const prepareAction = vi.fn(fresh(item))
    render(<StageActions item={item} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '验收通过' }))
    const dialog = await screen.findByRole('dialog', { name: '验收通过' })
    await act(async () => {
      await Promise.resolve()
    })
    expect(prepareAction).toHaveBeenCalledTimes(1)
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
    render(<StageActions item={item} run={run} prepareAction={fresh(item)} />)

    fireEvent.click(screen.getByRole('button', { name: '打回' }))
    const dialog = await screen.findByRole('dialog', { name: '打回验收' })
    await act(async () => {
      await Promise.resolve()
    })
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

  it('本地关票先弹确认，取消后不调用写操作', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('closing', { primarySkill: FLOW.close }))
    render(<StageActions item={item} run={run} prepareAction={fresh(item)} />)

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    const dialog = await screen.findByRole('dialog', { name: '关票' })
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  it('按 Escape 关闭对话框', async () => {
    const item = localIssue(makeDerived('closing'))
    render(
      <StageActions
        item={item}
        run={vi.fn(() => Promise.resolve(true))}
        prepareAction={fresh(item)}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    const dialog = await screen.findByRole('dialog', { name: '关票' })
    fireEvent.keyDown(within(dialog).getByLabelText('关票说明（可选）'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('写前刷新后动作已不适用时不打开确认框', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('closing'))
    const stale = localIssue(makeDerived('needs-triage'))
    const prepareAction = vi.fn(() => Promise.resolve(panelSnapshot([stale])))
    render(<StageActions item={item} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    await waitFor(() => {
      expect(prepareAction).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  it('写前刷新无法取得最新快照时不打开确认框', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('closing'))
    const prepareAction = vi.fn(() => Promise.resolve(null))
    render(<StageActions item={item} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '关票' }))
    await waitFor(() => {
      expect(prepareAction).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  it('写前刷新等待期间按钮禁用，重复点击不会开启第二个确认框', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const item = localIssue(makeDerived('closing'))
    let release!: (value: WorkflowSnapshot) => void
    const prepareAction = vi.fn(
      () =>
        new Promise<WorkflowSnapshot>((resolve) => {
          release = resolve
        }),
    )
    render(<StageActions item={item} run={run} prepareAction={prepareAction} />)
    const button = screen.getByRole<HTMLButtonElement>('button', { name: '关票' })

    fireEvent.click(button)
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(prepareAction).toHaveBeenCalledTimes(1)
    await act(async () => {
      release(panelSnapshot([item]))
      await Promise.resolve()
    })
    expect(await screen.findByRole('dialog', { name: '关票' })).toBeTruthy()
  })
})
