import * as React from 'react'

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FLOW, type IssueView, type WorkflowSnapshot } from '../protocol/workflow.ts'
import { githubIssue, makeDerived, panelSnapshot, pull, review } from './issue-test-support.ts'
import { PrCard } from './pr-card.tsx'

afterEach(cleanup)

function freshWith(item: IssueView): () => Promise<WorkflowSnapshot> {
  return () => Promise.resolve(panelSnapshot([item]))
}

describe('PrCard', () => {
  it('请求评审通过面板对话框提交登录名', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const pr = pull({ requestedReviewers: ['carol'] })
    const item = githubIssue({ derived: makeDerived('awaiting-acceptance'), prs: [pr] })
    const prepareAction = vi.fn(freshWith(item))
    render(<PrCard item={item} pr={pr} run={run} prepareAction={prepareAction} />)

    expect(screen.getByText('当前 head 还没有验收通过')).toBeTruthy()
    expect(screen.getByText('请求评审：carol')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '请求评审' }))
    const dialog = await screen.findByRole('dialog', {
      name: '输入评审人的登录名（GitHub / Gitea）',
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(prepareAction).toHaveBeenCalledTimes(1)
    const confirm = within(dialog).getByRole<HTMLButtonElement>('button', { name: '请求评审' })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText('登录名（GitHub / Gitea）'), {
      target: { value: 'bob' },
    })
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)

    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('request-review', { prNumber: 7, login: 'bob' })
    })
  })

  it('验收通过不填备注时只提交 PR 编号，验收绑定当前 head', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const pr = pull({ headSha: 'abc1234' })
    const item = githubIssue({ derived: makeDerived('awaiting-acceptance'), prs: [pr] })
    render(<PrCard item={item} pr={pr} run={run} prepareAction={freshWith(item)} />)

    fireEvent.click(screen.getByRole('button', { name: '验收通过' }))
    const dialog = await screen.findByRole('dialog', { name: '验收通过' })
    expect(within(dialog).getByText('确认在 abc1234 上验收通过？')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: '验收通过' }))

    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('accept', { prNumber: 7 })
    })
  })

  it('已验收的 head 显示批准人，并可在待结票时确认合入', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const pr = pull({ reviews: [review('bob', 'approved')] })
    const item = githubIssue({
      derived: makeDerived('closing', { primarySkill: FLOW.close }),
      prs: [pr],
    })
    render(<PrCard item={item} pr={pr} run={run} prepareAction={freshWith(item)} />)

    expect(screen.getByText('当前 head 已验收：bob')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '验收通过' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '合入' }))
    const dialog = await screen.findByRole('dialog', { name: '合入' })
    expect(within(dialog).getByText('确认合入 PR #7（已验收的 head-sh）？')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: '确认合入' }))

    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('merge', { prNumber: 7 })
    })
  })

  it('当前 head 被打回时显示打回状态，不再给出验收/合入按钮', () => {
    const pr = pull({ reviews: [review('bob', 'changes-requested')] })
    const item = githubIssue({ derived: makeDerived('in-progress'), prs: [pr] })
    render(
      <PrCard
        item={item}
        pr={pr}
        run={vi.fn(() => Promise.resolve(true))}
        prepareAction={freshWith(item)}
      />,
    )

    expect(screen.getByText('当前 head 被打回')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '验收通过' })).toBeNull()
    expect(screen.queryByRole('button', { name: '合入' })).toBeNull()
  })

  it('确认框使用写前刷新得到的最新 PR head', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const oldPr = pull({ headSha: 'oldhead' })
    const newPr = pull({ headSha: 'newhead' })
    const item = githubIssue({ derived: makeDerived('awaiting-acceptance'), prs: [oldPr] })
    const freshItem = githubIssue({
      derived: makeDerived('awaiting-acceptance'),
      prs: [newPr],
    })
    const prepareAction = vi.fn(() => Promise.resolve(panelSnapshot([freshItem])))
    render(<PrCard item={item} pr={oldPr} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '验收通过' }))
    const dialog = await screen.findByRole('dialog', { name: '验收通过' })
    expect(within(dialog).getByText('确认在 newhead 上验收通过？')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: '验收通过' }))
    await waitFor(() => {
      expect(run).toHaveBeenCalledWith('accept', { prNumber: 7 })
    })
  })

  it('刷新后 PR 已不满足条件时不打开确认框', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const pr = pull({ reviews: [review('bob', 'approved')] })
    const item = githubIssue({
      derived: makeDerived('closing', { primarySkill: FLOW.close }),
      prs: [pr],
    })
    const freshItem = githubIssue({ derived: makeDerived('in-progress'), prs: [pr] })
    const prepareAction = vi.fn(() => Promise.resolve(panelSnapshot([freshItem])))
    render(<PrCard item={item} pr={pr} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '合入' }))
    await waitFor(() => {
      expect(prepareAction).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  it('刷新取不到最新快照时不打开确认框', async () => {
    const run = vi.fn(() => Promise.resolve(true))
    const pr = pull({ reviews: [review('bob', 'approved')] })
    const item = githubIssue({
      derived: makeDerived('closing', { primarySkill: FLOW.close }),
      prs: [pr],
    })
    const prepareAction = vi.fn(() => Promise.resolve(null))
    render(<PrCard item={item} pr={pr} run={run} prepareAction={prepareAction} />)

    fireEvent.click(screen.getByRole('button', { name: '合入' }))
    await waitFor(() => {
      expect(prepareAction).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })
})
