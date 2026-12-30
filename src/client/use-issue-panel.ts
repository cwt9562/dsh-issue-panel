/** 面板数据层：读取快照、刷新、提交写操作，并保护过期的异步结果。 */
import * as React from 'react'

import type { ActionRequest, WorkflowSnapshot } from '../protocol/workflow.ts'
import type { PanelClient } from './rpc.ts'

export interface IssuePanelState {
  readonly snapshot: WorkflowSnapshot | null
  readonly loading: boolean
  readonly error: string | null
  readonly refresh: () => void
  readonly runAction: (request: ActionRequest) => Promise<boolean>
}

export function useIssuePanel(
  client: PanelClient,
  workspaceRoot: string | undefined,
): IssuePanelState {
  const [snapshot, setSnapshot] = React.useState<WorkflowSnapshot | null>(null)
  const [loading, setLoading] = React.useState(workspaceRoot !== undefined)
  const [error, setError] = React.useState<string | null>(null)
  const requestRef = React.useRef(0)
  const workspaceRef = React.useRef(workspaceRoot)
  workspaceRef.current = workspaceRoot

  const load = React.useCallback(async (): Promise<void> => {
    const seq = ++requestRef.current
    if (workspaceRoot === undefined) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const result = await client.snapshot(workspaceRoot)
    if (seq !== requestRef.current) return
    if (result.ok) setSnapshot(result.data)
    else setError(result.error.message)
    setLoading(false)
  }, [client, workspaceRoot])

  React.useEffect(() => {
    requestRef.current += 1
    setSnapshot(null)
    setError(null)
    setLoading(false)
    if (workspaceRoot !== undefined) void load()
    return () => {
      requestRef.current += 1
    }
  }, [load, workspaceRoot])

  const refresh = React.useCallback((): void => {
    void load()
  }, [load])

  const runAction = React.useCallback(
    async (request: ActionRequest): Promise<boolean> => {
      const result = await client.action(request)
      if (workspaceRef.current !== request.workspaceRoot) return false
      if (result.ok) {
        setSnapshot(result.data)
        setError(null)
        return true
      }
      setError(result.error.message)
      return false
    },
    [client],
  )

  return { snapshot, loading, error, refresh, runAction }
}
