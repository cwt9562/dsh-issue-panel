import * as React from 'react'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { App } from './app.tsx'
import { githubIssue, panelSnapshot } from './issue-test-support.ts'
import type { PanelClient } from './rpc.ts'
import { createSessionStore } from './session.ts'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const ROOT = '/work/demo'

function clientWith(
  snapshot: PanelClient['snapshot'],
  envCheck: PanelClient['envCheck'] = () => Promise.resolve({ ok: true, data: { checks: [] } }),
): PanelClient {
  return {
    snapshot,
    envCheck,
    action: () => Promise.reject(new Error('unused')),
  }
}

type SnapshotResult = Awaited<ReturnType<PanelClient['snapshot']>>

function deferred(): {
  readonly promise: Promise<SnapshotResult>
  readonly resolve: (value: SnapshotResult) => void
} {
  let resolve!: (value: SnapshotResult) => void
  const promise = new Promise<SnapshotResult>((next) => {
    resolve = next
  })
  return { promise, resolve }
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
  })
}

describe('App', () => {
  it('顶部有 Issue、PR、Wiki、帮助、环境检查五个页签，帮助目前是置灰占位', () => {
    const unusedClient: PanelClient = {
      snapshot: () => Promise.reject(new Error('unused')),
      envCheck: () => Promise.reject(new Error('unused')),
      action: () => Promise.reject(new Error('unused')),
    }
    render(
      <App client={unusedClient} starterStore={createSessionStore()} workspaceRoot={undefined} />,
    )

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent.trim())).toEqual([
      'Issue',
      'PR',
      'Wiki',
      '帮助',
      '环境检查',
    ])
    const help = screen.getByRole<HTMLButtonElement>('tab', { name: '帮助' })
    expect(help.disabled).toBe(true)
    expect(help.getAttribute('title')).toBe('帮助页以后再做')
    expect(help.querySelector('[data-icon="help"]')).not.toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('tab', { name: '环境检查' }).disabled).toBe(false)
  })

  it('列表可见时满 60 秒自动强制刷新，显示刷新中并保留搜索和列表节点', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
    })
    const second = panelSnapshot([githubIssue({ title: '演示工单 新' })], {
      workspaceRoot: ROOT,
      fetchedAt: 2,
    })
    const pending = deferred()
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockReturnValueOnce(pending.promise)
    const view = render(
      <App
        client={clientWith(snapshot)}
        starterStore={createSessionStore()}
        workspaceRoot={ROOT}
      />,
    )
    await flush()
    expect(screen.getByRole('button', { name: '演示工单' })).toBeTruthy()
    expect(snapshot).toHaveBeenCalledTimes(1)
    expect(snapshot).toHaveBeenCalledWith(ROOT)
    const page = view.container.firstElementChild
    if (!(page instanceof HTMLElement)) throw new Error('缺少面板容器')
    page.scrollTop = 120

    const search = screen.getByPlaceholderText<HTMLInputElement>('搜索标题或编号')
    fireEvent.change(search, { target: { value: '演示' } })
    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '刷新中…' }).disabled).toBe(true)
    expect(screen.getByPlaceholderText('搜索标题或编号')).toBe(search)
    expect(search.value).toBe('演示')

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)

    act(() => {
      pending.resolve({ ok: true, data: second })
    })
    await flush()
    expect(screen.getByRole('button', { name: '演示工单 新' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '刷新' })).toBeTruthy()
    expect(search.value).toBe('演示')
    expect(page.scrollTop).toBe(120)
  })

  it('进入详情暂停自动刷新，返回列表立即强制刷新', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
    })
    const second = panelSnapshot([githubIssue({ title: '演示工单 新' })], {
      workspaceRoot: ROOT,
      fetchedAt: 2,
    })
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockResolvedValueOnce({ ok: true, data: second })
    render(
      <App
        client={clientWith(snapshot)}
        starterStore={createSessionStore()}
        workspaceRoot={ROOT}
      />,
    )
    await flush()
    fireEvent.click(screen.getByRole('button', { name: '演示工单' }))
    expect(screen.getByRole('button', { name: /返回列表/ })).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(1)

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /返回列表/ }))
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    expect(screen.getByRole('button', { name: '演示工单 新' })).toBeTruthy()
  })

  it('切到环境检查暂停自动刷新，切回 Issue 立即强制刷新', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
    })
    const second = panelSnapshot([githubIssue({ title: '演示工单 新' })], {
      workspaceRoot: ROOT,
      fetchedAt: 2,
    })
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockResolvedValueOnce({ ok: true, data: second })
    render(
      <App
        client={clientWith(snapshot)}
        starterStore={createSessionStore()}
        workspaceRoot={ROOT}
      />,
    )
    await flush()
    fireEvent.click(screen.getByRole('tab', { name: '环境检查' }))
    await flush()
    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(1)

    act(() => {
      fireEvent.click(screen.getByRole('tab', { name: 'Issue' }))
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    expect(screen.getByRole('button', { name: '演示工单 新' })).toBeTruthy()
  })

  it('自动刷新失败保留列表并显示错误，下一周期重试成功后清除错误', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
    })
    const second = panelSnapshot([githubIssue({ title: '演示工单 新' })], {
      workspaceRoot: ROOT,
      fetchedAt: 2,
    })
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockResolvedValueOnce({
        ok: false,
        error: { code: 'refresh-failed', message: '刷新失败' },
      })
      .mockResolvedValueOnce({ ok: true, data: second })
    render(
      <App
        client={clientWith(snapshot)}
        starterStore={createSessionStore()}
        workspaceRoot={ROOT}
      />,
    )
    await flush()
    expect(screen.getByRole('button', { name: '演示工单' })).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(screen.getByText('刷新失败')).toBeTruthy()
    expect(screen.getByRole('button', { name: '演示工单' })).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(3)
    expect(screen.queryByText('刷新失败')).toBeNull()
    expect(screen.getByRole('button', { name: '演示工单 新' })).toBeTruthy()
  })

  it('自动刷新收到旧快照警告时保留列表并显示警告', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
    })
    const warning = '刷新失败，显示的是 2026-01-01T00:00:00.000Z 读取的缓存：远程不可用'
    const fallback = panelSnapshot([githubIssue({ title: '演示工单' })], {
      workspaceRoot: ROOT,
      fetchedAt: 1,
      warnings: [warning],
      fromCache: true,
    })
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockResolvedValueOnce({ ok: true, data: fallback })
    render(
      <App
        client={clientWith(snapshot)}
        starterStore={createSessionStore()}
        workspaceRoot={ROOT}
      />,
    )
    await flush()

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(screen.getByText(warning)).toBeTruthy()
    expect(screen.getByRole('button', { name: '演示工单' })).toBeTruthy()
  })

  it('切换工作区后清理旧定时器，只为新工作区继续周期刷新', async () => {
    vi.useFakeTimers()
    const first = panelSnapshot([githubIssue({ title: '工作区一' })], {
      workspaceRoot: '/work/one',
      fetchedAt: 1,
    })
    const second = panelSnapshot([githubIssue({ title: '工作区二' })], {
      workspaceRoot: '/work/two',
      fetchedAt: 2,
    })
    const third = panelSnapshot([githubIssue({ title: '工作区二 新' })], {
      workspaceRoot: '/work/two',
      fetchedAt: 3,
    })
    const snapshot = vi
      .fn<PanelClient['snapshot']>()
      .mockResolvedValueOnce({ ok: true, data: first })
      .mockResolvedValueOnce({ ok: true, data: second })
      .mockResolvedValueOnce({ ok: true, data: third })
    const client = clientWith(snapshot)
    const view = render(
      <App client={client} starterStore={createSessionStore()} workspaceRoot="/work/one" />,
    )
    await flush()
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    view.rerender(
      <App client={client} starterStore={createSessionStore()} workspaceRoot="/work/two" />,
    )
    await flush()
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith('/work/two')

    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(2)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(snapshot).toHaveBeenCalledTimes(3)
    expect(snapshot).toHaveBeenLastCalledWith('/work/two', { force: true })
  })
})
