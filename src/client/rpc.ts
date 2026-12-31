/** 浏览器侧 RPC 客户端：只依赖 protocol 的形状。 */
import { RPC_METHODS, RPC_PATH } from '../protocol/workflow.ts'
import type {
  ActionRequest,
  EnvCheckReport,
  RpcResult,
  WorkflowSnapshot,
} from '../protocol/workflow.ts'
import { M } from './messages.ts'

export interface PanelClient {
  snapshot(
    workspaceRoot: string,
    options?: { readonly force?: boolean },
  ): Promise<RpcResult<WorkflowSnapshot>>
  envCheck(workspaceRoot: string): Promise<RpcResult<EnvCheckReport>>
  action(request: ActionRequest): Promise<RpcResult<WorkflowSnapshot>>
}

type FetchLike = typeof fetch

export function createPanelClient(fetchImpl: FetchLike = fetch): PanelClient {
  return {
    snapshot: (workspaceRoot, options) =>
      call<WorkflowSnapshot>(
        fetchImpl,
        RPC_METHODS.snapshot,
        options?.force === true ? { workspaceRoot, force: true } : { workspaceRoot },
      ),
    envCheck: (workspaceRoot) =>
      call<EnvCheckReport>(fetchImpl, RPC_METHODS.envCheck, { workspaceRoot }),
    action: (request) => call<WorkflowSnapshot>(fetchImpl, RPC_METHODS.action, request),
  }
}

async function call<T>(
  fetchImpl: FetchLike,
  method: string,
  params: unknown,
): Promise<RpcResult<T>> {
  try {
    const response = await fetchImpl(RPC_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ method, params }),
    })
    if (!response.ok) {
      return failure('http-failed', M.rpc.httpFailed(response.status))
    }
    const body: unknown = await response.json()
    if (!isRpcResult(body)) return failure('bad-response', M.rpc.badResponse)
    if (!body.ok) return body
    return { ok: true, data: body.data as T }
  } catch (error) {
    const detail = error instanceof Error ? error.message : M.common.unknownError
    return failure('network-failed', M.rpc.networkFailed(detail))
  }
}

function isRpcResult(value: unknown): value is RpcResult<unknown> {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false
  if (value.ok === true) return 'data' in value
  if (value.ok !== false || !('error' in value)) return false
  const error = value.error
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  )
}

function failure<T>(code: string, message: string): RpcResult<T> {
  return { ok: false, error: { code, message } }
}
