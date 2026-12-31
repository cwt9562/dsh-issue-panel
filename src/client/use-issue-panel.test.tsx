import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { panelSnapshot } from './issue-test-support.ts'
import { M } from './messages.ts'
import type { PanelClient } from './rpc.ts'
import { useIssuePanel } from './use-issue-panel.ts'

afterEach(cleanup)

const ROOT = '/work/demo'

function clientWith(
  snapshotImpl: PanelClient['snapshot'],
  actionImpl: PanelClient['action'] = () => Promise.resolve({ ok: true, data: panelSnapshot([]) }),
): {
  readonly client: PanelClient
  readonly snapshot: ReturnType<typeof vi.fn<PanelClient['snapshot']>>
  readonly action: ReturnType<typeof vi.fn<PanelClient['action']>>
} {
  const snapshot = vi.fn<PanelClient['snapshot']>(snapshotImpl)
  const action = vi.fn<PanelClient['action']>(actionImpl)
  const envCheck = vi.fn<PanelClient['envCheck']>(() => Promise.reject(new Error('unused')))
  return { client: { snapshot, action, envCheck }, snapshot, action }
}

describe('useIssuePanel', () => {
  it('初始加载用普通读取，refresh 强制读取', async () => {
    const { client, snapshot } = clientWith(() =>
      Promise.resolve({ ok: true, data: panelSnapshot([]) }),
    )
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(snapshot).toHaveBeenCalledTimes(1)
    expect(snapshot).toHaveBeenCalledWith(ROOT)

    act(() => {
      result.current.refresh()
    })
    await waitFor(() => {
      expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    })
  })

  it('读取在途时不追加刷新请求，完成后可以再次刷新', async () => {
    let settle!: (value: Awaited<ReturnType<PanelClient['snapshot']>>) => void
    const pending = new Promise<Awaited<ReturnType<PanelClient['snapshot']>>>((resolve) => {
      settle = resolve
    })
    const first = panelSnapshot([], { fetchedAt: 1 })
    const second = panelSnapshot([], { fetchedAt: 2 })
    let calls = 0
    const { client, snapshot } = clientWith(() => {
      calls += 1
      return calls === 1 ? pending : Promise.resolve({ ok: true, data: second })
    })
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    expect(snapshot).toHaveBeenCalledTimes(1)

    act(() => {
      result.current.refresh()
      result.current.refresh()
    })
    expect(snapshot).toHaveBeenCalledTimes(1)
    await act(async () => {
      settle({ ok: true, data: first })
      await pending
    })
    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(result.current.snapshot).toEqual(first)

    act(() => {
      result.current.refresh()
    })
    await waitFor(() => {
      expect(result.current.snapshot).toEqual(second)
    })
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
  })

  it('prepareAction 强制读取并把最新快照交给写操作确认框', async () => {
    const old = panelSnapshot([], { fetchedAt: 1 })
    const fresh = panelSnapshot([], { fetchedAt: 2 })
    let calls = 0
    const { client, snapshot } = clientWith(() => {
      calls += 1
      return Promise.resolve({ ok: true, data: calls === 1 ? old : fresh })
    })
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    await waitFor(() => {
      expect(result.current.snapshot?.fetchedAt).toBe(1)
    })

    const prepared = await act(() => result.current.prepareAction())
    expect(prepared).toEqual(fresh)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    expect(result.current.snapshot).toEqual(fresh)
    expect(result.current.error).toBeNull()
  })

  it('prepareAction 拿到回退快照时返回 null 并显示错误', async () => {
    const old = panelSnapshot([], { fetchedAt: 1 })
    const fallback = panelSnapshot([], { fromCache: true, warnings: ['刷新失败'] })
    let calls = 0
    const { client } = clientWith(() => {
      calls += 1
      return Promise.resolve({ ok: true, data: calls === 1 ? old : fallback })
    })
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    await waitFor(() => {
      expect(result.current.snapshot?.fetchedAt).toBe(1)
    })

    const prepared = await act(() => result.current.prepareAction())
    expect(prepared).toBeNull()
    expect(result.current.error).toBe(M.actions.freshUnavailable)
    expect(result.current.snapshot).toEqual(fallback)
  })

  it('写操作失败后自动强制刷新面板并保留错误', async () => {
    const initial = panelSnapshot([], { fetchedAt: 1 })
    const after = panelSnapshot([], { fetchedAt: 2 })
    let snapCalls = 0
    const { client, snapshot } = clientWith(
      () => {
        snapCalls += 1
        return Promise.resolve({ ok: true, data: snapCalls === 1 ? initial : after })
      },
      () => Promise.resolve({ ok: false, error: { code: 'action-failed', message: '状态已变化' } }),
    )
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    await waitFor(() => {
      expect(result.current.snapshot?.fetchedAt).toBe(1)
    })

    const ok = await act(() =>
      result.current.runAction({ workspaceRoot: ROOT, itemKey: 'github:1', action: 'claim' }),
    )
    expect(ok).toBe(false)
    expect(result.current.error).toBe('状态已变化')
    await waitFor(() => {
      expect(result.current.snapshot?.fetchedAt).toBe(2)
    })
    expect(snapshot).toHaveBeenCalledTimes(2)
    expect(snapshot).toHaveBeenLastCalledWith(ROOT, { force: true })
    expect(result.current.error).toBe('状态已变化')
  })

  it('写操作成功用返回的最新快照更新并清除错误', async () => {
    const initial = panelSnapshot([], { fetchedAt: 1 })
    const updated = panelSnapshot([], { fetchedAt: 3 })
    const { client, snapshot } = clientWith(
      () => Promise.resolve({ ok: true, data: initial }),
      () => Promise.resolve({ ok: true, data: updated }),
    )
    const { result } = renderHook(() => useIssuePanel(client, ROOT))
    await waitFor(() => {
      expect(result.current.snapshot?.fetchedAt).toBe(1)
    })

    const ok = await act(() =>
      result.current.runAction({ workspaceRoot: ROOT, itemKey: 'github:1', action: 'claim' }),
    )
    expect(ok).toBe(true)
    expect(result.current.snapshot).toEqual(updated)
    expect(result.current.error).toBeNull()
    expect(snapshot).toHaveBeenCalledTimes(1)
  })
})
