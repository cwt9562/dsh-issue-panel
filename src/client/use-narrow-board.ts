/** 按看板自身宽度选择窄栏布局；不看窗口宽度，宽窄切换跟随右栏拖动。 */
import * as React from 'react'

/** 右栏约 416px 以下进入窄栏；300px 最小宽度一定命中，约 525px 仍是宽栏。 */
export const NARROW_BOARD_MAX_WIDTH = 400

export function useNarrowBoard(): {
  readonly containerRef: React.RefObject<HTMLDivElement | null>
  readonly narrow: boolean
} {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [narrow, setNarrow] = React.useState(false)

  React.useLayoutEffect(() => {
    const container = containerRef.current
    if (container === null) return undefined
    const update = (width: number): void => {
      if (width > 0) setNarrow(width <= NARROW_BOARD_MAX_WIDTH)
    }
    update(container.clientWidth)
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      update(entries[entries.length - 1]?.contentRect.width ?? container.clientWidth)
    })
    observer.observe(container)
    return () => {
      observer.disconnect()
    }
  }, [])

  return { containerRef, narrow }
}
