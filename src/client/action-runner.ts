/** 写操作的前端运行器：防重复点击、维护 busy，供多个按钮组共用。 */
import * as React from 'react'

import type { ActionKind, IssueView, WorkflowSnapshot } from '../protocol/workflow.ts'

export interface StageActionExtra {
  readonly prNumber?: number
  readonly login?: string
  readonly body?: string
}

export type RunStageAction = (action: ActionKind, extra?: StageActionExtra) => Promise<boolean>

export type PrepareAction = () => Promise<WorkflowSnapshot | null>

export interface StageActionRunner {
  readonly busy: boolean
  readonly prepare: () => Promise<WorkflowSnapshot | null>
  readonly execute: (action: ActionKind, extra?: StageActionExtra) => Promise<boolean>
}

export function useStageActions(
  run: RunStageAction,
  prepareAction: PrepareAction,
): StageActionRunner {
  const [busy, setBusy] = React.useState(false)
  const busyRef = React.useRef(false)
  const prepare = React.useCallback(async (): Promise<WorkflowSnapshot | null> => {
    if (busyRef.current) return null
    busyRef.current = true
    setBusy(true)
    try {
      return await prepareAction()
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [prepareAction])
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
  return { busy, prepare, execute }
}

/** 先取得最新快照，只有该工单在新状态下仍满足条件时才执行回调。 */
export async function withFreshItem(
  prepareAction: PrepareAction,
  itemKey: string,
  applicable: (item: IssueView) => boolean,
  onReady: (item: IssueView) => void,
): Promise<void> {
  const fresh = await prepareAction()
  const item = fresh?.items.find((entry) => entry.key === itemKey)
  if (item !== undefined && applicable(item)) onReady(item)
}
