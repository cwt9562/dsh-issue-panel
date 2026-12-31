/** 列表页自动刷新：仅在列表可见时按固定周期触发强制刷新。 */
import * as React from 'react'

export const LIST_AUTO_REFRESH_INTERVAL_MS = 60_000

export interface ListAutoRefreshOptions {
  readonly workspaceRoot: string | undefined
  readonly listVisible: boolean
  readonly refresh: () => void
}

function isPageVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden'
}

export function useListAutoRefresh(options: ListAutoRefreshOptions): void {
  const { workspaceRoot, listVisible, refresh } = options
  const [pageVisible, setPageVisible] = React.useState<boolean>(isPageVisible)
  const refreshRef = React.useRef(refresh)
  refreshRef.current = refresh
  const historyRef = React.useRef<{
    readonly workspaceRoot: string | undefined
    readonly hasBeenActive: boolean
  }>({ workspaceRoot, hasBeenActive: false })

  React.useEffect(() => {
    const update = (): void => {
      setPageVisible(isPageVisible())
    }
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  const active = workspaceRoot !== undefined && listVisible && pageVisible

  React.useEffect(() => {
    if (!active) {
      const previous = historyRef.current
      historyRef.current = {
        workspaceRoot,
        hasBeenActive: previous.workspaceRoot === workspaceRoot ? previous.hasBeenActive : false,
      }
      return undefined
    }
    const previous = historyRef.current
    const returning = previous.workspaceRoot === workspaceRoot && previous.hasBeenActive
    historyRef.current = { workspaceRoot, hasBeenActive: true }
    if (returning) refreshRef.current()
    const timer = globalThis.setInterval(() => {
      refreshRef.current()
    }, LIST_AUTO_REFRESH_INTERVAL_MS)
    return () => {
      globalThis.clearInterval(timer)
    }
  }, [active, workspaceRoot])
}
