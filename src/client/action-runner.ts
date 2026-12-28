/** 写操作的前端运行器：防重复点击、维护 busy，供多个按钮组共用。 */
import * as React from 'react'

import type { ActionKind } from '../protocol/workflow.ts'

export interface StageActionExtra {
  readonly prNumber?: number
  readonly login?: string
  readonly body?: string
}

export type RunStageAction = (action: ActionKind, extra?: StageActionExtra) => Promise<boolean>

export interface StageActionRunner {
  readonly busy: boolean
  readonly execute: (action: ActionKind, extra?: StageActionExtra) => Promise<boolean>
}

export function useStageActions(run: RunStageAction): StageActionRunner {
  const [busy, setBusy] = React.useState(false)
  const busyRef = React.useRef(false)
  const execute = React.useCallback(
    async (action: ActionKind, extra?: StageActionExtra): Promise<boolean> => {
      if (busyRef.current) return false
      busyRef.current = true
      setBusy(true)
      try {
        return await run(action, extra)
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [run],
  )
  return { busy, execute }
}
