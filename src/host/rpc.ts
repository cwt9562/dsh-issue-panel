/** RPC 分发与 HTTP 适配：只做参数校验与结果包装，业务逻辑在各服务里。 */
import type { CommandRunner } from '../core/command.ts'
import {
  RPC_METHODS,
  type ActionKind,
  type ActionRequest,
  type RpcResult,
} from '../protocol/workflow.ts'
import { runAction } from './actions.ts'
import { isRecord, readSkillRegistry, type DshContext } from './dsh-types.ts'
import { runEnvCheck } from './env-check.ts'
import type { SnapshotCacheService } from './snapshot-cache.ts'

export interface RpcHandler {
  handle(method: string, params: unknown): Promise<RpcResult<unknown>>
}

export function createRpcHandler(
  scope: DshContext,
  run: CommandRunner,
  snapshots: SnapshotCacheService,
): RpcHandler {
  return {
    async handle(method, params) {
      try {
        return { ok: true, data: await dispatch(method, params) }
      } catch (error) {
        return {
          ok: false,
          error: {
            code: errorCode(method),
            message: error instanceof Error ? error.message : String(error),
          },
        }
      }
    },
  }

  async function dispatch(method: string, params: unknown): Promise<unknown> {
    const workspaceRoot = readWorkspaceRoot(params)
    if (method === RPC_METHODS.snapshot) {
      return snapshots.get(workspaceRoot, { force: readSnapshotForce(params) })
    }
    if (method === RPC_METHODS.envCheck) {
      return runEnvCheck({
        run,
        workspaceRoot,
        listSkills: skillNamesLister(scope, workspaceRoot),
      })
    }
    if (method === RPC_METHODS.action) return runAction(run, snapshots, readActionRequest(params))
    throw new Error(`未知 RPC 方法：${method}`)
  }
}

function readSnapshotForce(params: unknown): boolean {
  if (!isRecord(params) || params.force === undefined) return false
  if (typeof params.force !== 'boolean') throw new Error('force 必须是布尔值')
  return params.force
}

function errorCode(method: string): string {
  return method === RPC_METHODS.action ? 'action-failed' : 'rpc-failed'
}

function readWorkspaceRoot(params: unknown): string {
  if (
    !isRecord(params) ||
    typeof params.workspaceRoot !== 'string' ||
    params.workspaceRoot.length === 0
  ) {
    throw new Error('请求缺少 workspaceRoot')
  }
  return params.workspaceRoot
}

function readActionRequest(params: unknown): ActionRequest {
  if (!isRecord(params)) throw new Error('请求体必须是对象')
  const workspaceRoot = readWorkspaceRoot(params)
  const itemKey = readString(params.itemKey, 'itemKey')
  const action = readActionKind(params.action)
  const request: ActionRequest = {
    workspaceRoot,
    itemKey,
    action,
    ...(typeof params.prNumber === 'number' ? { prNumber: params.prNumber } : {}),
    ...(typeof params.login === 'string' ? { login: params.login } : {}),
    ...(typeof params.body === 'string' ? { body: params.body } : {}),
  }
  return request
}

function readString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.length === 0) throw new Error(`请求缺少 ${name}`)
  return value
}

const ACTIONS: readonly ActionKind[] = [
  'claim',
  'assign',
  'request-review',
  'accept',
  'reject',
  'merge',
  'close',
]

function readActionKind(value: unknown): ActionKind {
  if (typeof value !== 'string' || !ACTIONS.includes(value as ActionKind)) {
    throw new Error('未知的写操作')
  }
  return value as ActionKind
}

function skillNamesLister(
  scope: DshContext,
  workspaceRoot: string,
): (() => Promise<readonly string[]>) | undefined {
  const registry = readSkillRegistry(scope.get('skills'))
  if (registry === undefined) return undefined
  return async () => (await registry.list({ cwd: workspaceRoot })).map((skill) => skill.name)
}

export function createRpcFetchHandler(
  handler: RpcHandler,
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method !== 'POST') return new Response('method not allowed', { status: 405 })
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json(failure('请求体不是有效 JSON'), { status: 400 })
    }
    if (!isRecord(body) || typeof body.method !== 'string') {
      return Response.json(failure('请求缺少 method'), { status: 400 })
    }
    return Response.json(await handler.handle(body.method, body.params), { status: 200 })
  }
}

function failure(message: string): RpcResult<unknown> {
  return { ok: false, error: { code: 'bad-request', message } }
}
