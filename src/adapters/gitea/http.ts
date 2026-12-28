/** 基于全局 fetch 的最小 Gitea REST 客户端；令牌只进 Authorization 头。 */
import type { GiteaConnection } from './connection.ts'

export type GiteaFetch = (url: string, init?: RequestInit) => Promise<Response>
export type GiteaMethod = 'GET' | 'POST' | 'PATCH'

export class GiteaApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'GiteaApiError'
    this.status = status
  }
}

/** 仓库范围的 API 路径前缀。 */
export function giteaRepoPath(connection: GiteaConnection): string {
  return `/repos/${encodeURIComponent(connection.owner)}/${encodeURIComponent(connection.name)}`
}

/** 请求一个 Gitea API；失败时抛出带 HTTP 状态且不含 token 的错误。 */
export async function giteaRequest<T>(
  connection: GiteaConnection,
  fetchImpl: GiteaFetch,
  method: GiteaMethod,
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    Authorization: `token ${connection.token}`,
  }
  const init: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(30_000),
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  let response: Response
  try {
    response = await fetchImpl(`${connection.apiBase}${path}`, init)
  } catch (error) {
    throw new Error(`无法连接 Gitea：${errorMessage(error)}`, { cause: error })
  }
  const text = await response.text()
  if (!response.ok) {
    const detail = text.replace(/\s+/g, ' ').trim().slice(0, 300)
    const suffix = detail.length > 0 ? `：${detail}` : ''
    throw new GiteaApiError(
      response.status,
      `Gitea API ${method} ${path.split('?')[0] ?? path} 失败（HTTP ${String(response.status)}）${suffix}`,
    )
  }
  if (text.trim().length === 0) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error('Gitea 返回的内容不是有效 JSON')
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
