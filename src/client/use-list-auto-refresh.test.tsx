import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LIST_AUTO_REFRESH_INTERVAL_MS, useListAutoRefresh } from './use-list-auto-refresh.ts'

const ROOT = '/work/demo'
const originalVisibility = Object.getOwnPropertyDescriptor(document, 'visibilityState')

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  cleanup()
  if (originalVisibility === undefined) {
    delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState
  } else {
    Object.defineProperty(document, 'visibilityState', originalVisibility)
  }
  vi.useRealTimers()
})

interface HookProps {
  readonly workspaceRoot: string | undefined
  readonly listVisible: boolean
  readonly refresh: () => void
}

function renderAuto(overrides: Partial<HookProps> = {}) {
  const refresh = overrides.refresh ?? vi.fn()
  const view = renderHook(
    (props: HookProps) => {
      useListAutoRefresh(props)
    },
    {
      initialProps: {
        workspaceRoot: ROOT,
        listVisible: true,
        refresh,
        ...overrides,
      },
    },
  )
  return { refresh, ...view }
}

describe('useListAutoRefresh', () => {
  it('首次可见不立即刷新，满 60 秒后每个周期触发一次', () => {
    vi.useFakeTimers()
    const { refresh } = renderAuto()

    expect(LIST_AUTO_REFRESH_INTERVAL_MS).toBe(60_000)
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(LIST_AUTO_REFRESH_INTERVAL_MS)
    })
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('页面隐藏时暂停，重新可见立即刷新并恢复单个周期', () => {
    vi.useFakeTimers()
    const { refresh } = renderAuto()

    act(() => {
      vi.advanceTimersByTime(30_000)
      setVisibility('hidden')
    })
    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(refresh).not.toHaveBeenCalled()

    act(() => {
      setVisibility('visible')
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('列表不可见时暂停，返回列表立即刷新并恢复周期', () => {
    vi.useFakeTimers()
    const { refresh, rerender } = renderAuto()

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    rerender({ workspaceRoot: ROOT, listVisible: false, refresh })
    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(refresh).not.toHaveBeenCalled()

    rerender({ workspaceRoot: ROOT, listVisible: true, refresh })
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('首次条件延迟满足不立即刷新，之后才开始周期', () => {
    vi.useFakeTimers()
    setVisibility('hidden')
    const { refresh } = renderAuto()

    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      setVisibility('visible')
    })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('切换工作区不立即刷新，并替换旧工作区的定时器', () => {
    vi.useFakeTimers()
    const { refresh, rerender } = renderAuto()

    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    rerender({ workspaceRoot: '/work/other', listVisible: true, refresh })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(59_000)
    })
    expect(refresh).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1_000)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('卸载后清理定时器与可见性监听', () => {
    vi.useFakeTimers()
    const { refresh, unmount } = renderAuto()

    unmount()
    act(() => {
      vi.advanceTimersByTime(180_000)
      setVisibility('hidden')
      setVisibility('visible')
    })
    expect(refresh).not.toHaveBeenCalled()
  })
})
