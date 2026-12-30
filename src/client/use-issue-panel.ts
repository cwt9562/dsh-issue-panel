/** 面板数据层：读取缓存快照、强制刷新、写前准备与提交写操作，并保护过期的异步结果。 */
import * as React from 'react'

import type { ActionRequest, WorkflowSnapshot } from '../protocol/workflow.ts'
import { M } from './messages.ts'
import type { PanelClient } from './rpc.ts'

export interface IssuePanelState {
  readonly snapshot: WorkflowSnapshot | null
  readonly loading: boolean
  readonly error: string | null
  readonly refresh: () => void
  readonly prepareAction: () => Promise<WorkflowSnapshot | null>
  readonly runAction: (request: ActionRequest) => Promise<boolean>
}

interface LoadOptions {
  readonly keepError?: boolean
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

  const load = React.useCallback(
    async (force: boolean, options?: LoadOptions): Promise<WorkflowSnapshot | null> => {
      const seq = ++requestRef.current
      if (workspaceRoot === undefined) {
        setLoading(false)
        return null
      }
      setLoading(true)
      if (options?.keepError !== true) setError(null)
      const result = force
        ? await client.snapshot(workspaceRoot, { force: true })
        : await client.snapshot(workspaceRoot)
      if (seq !== requestRef.current || workspaceRef.current !== workspaceRoot) return null
      setLoading(false)
      if (!result.ok) {
        if (options?.keepError !== true) setError(result.error.message)
        return null
      }
      setSnapshot(result.data)
      return result.data
    },
    [client, workspaceRoot],
  )

  React.useEffect(() => {
    requestRef.current += 1
    setSnapshot(null)
    setError(null)
    setLoading(false)
    if (workspaceRoot !== undefined) void load(false)
    return () => {
      requestRef.current += 1
    }
  }, [load, workspaceRoot])

  const refresh = React.useCallback((): void => {
    void load(true)
  }, [load])

  const prepareAction = React.useCallback(async (): Promise<WorkflowSnapshot | null> => {
    const fresh = await load(true)
    if (fresh === null) return null
    if (fresh.fromCache) {
      setError(M.actions.freshUnavailable)
      return null
    }
    return fresh
  }, [load])

  const runAction = React.useCallback(
    async (request: ActionRequest): Promise<boolean> => {
      const result = await client.action(request)
      if (workspaceRef.current !== request.workspaceRoot) return false
      if (result.ok) {
        requestRef.current += 1
        setSnapshot(result.data)
        setError(null)
        return true
      }
      setError(result.error.message)
      void load(false, { keepError: true })
      return false
    },
    [client, load],
  )

  return { snapshot, loading, error, refresh, prepareAction, runAction }
}
