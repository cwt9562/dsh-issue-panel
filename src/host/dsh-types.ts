/**
 * DSH 宿主服务的最小本地声明。DSH 没有随包发布的公开类型入口，只声明插件实际用到的成员，
 * 每次读取后仍做存在性检查。
 */

export interface DshLogger {
  info(...args: readonly unknown[]): void
  warn(...args: readonly unknown[]): void
  error(...args: readonly unknown[]): void
}

export interface DshContext {
  logger(name?: string): DshLogger
  get(name: string): unknown
  inject(deps: readonly string[], callback: (scope: DshContext) => void): unknown
  effect(setup: () => () => void, label?: string): unknown
}

interface CollectedOutputLike {
  readFrom(offset: number): { readonly text: string }
}

interface SubprocessHandleLike {
  readonly collected: {
    readonly stdout?: CollectedOutputLike
    readonly stderr?: CollectedOutputLike
  }
  readonly done: Promise<{ readonly exitCode: number | null }>
}

interface SubprocessSpawnSpecLike {
  readonly argv: readonly string[]
  readonly cwd: string
  readonly stdio: {
    readonly stdin: 'ignore'
    readonly stdout: { readonly maxBytes: number }
    readonly stderr: { readonly maxBytes: number }
  }
  readonly graceMs: number
  readonly signal?: AbortSignal
  readonly env?: Readonly<Record<string, string>>
}

export interface SubprocessLike {
  resolveExecutable(command: string): Promise<string>
  spawn(spec: SubprocessSpawnSpecLike): SubprocessHandleLike
}

interface ConnectionRouteLike {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: 'buffered'
  readonly fetch: (request: Request) => Promise<Response>
}

export interface ConnectionLike {
  readonly fetch: {
    register(route: ConnectionRouteLike): () => Promise<void>
  }
}

export interface SkillRegistrationLike {
  readonly name: string
  readonly description: string
  readonly content: string
  readonly source: string
  readonly invocation?: {
    readonly modelInvocable: boolean
    readonly userInvocable: boolean
  }
}

export interface SkillRegistryLike {
  register(skill: SkillRegistrationLike): () => void
  list(options?: { readonly cwd?: string }): Promise<readonly { readonly name: string }[]>
}

export interface StorageTableLike {
  get(key: string): unknown
  entries(): IterableIterator<[string, unknown]>
  put(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<boolean>
}

export interface StorageDomainHandleLike {
  table(name: string): StorageTableLike
  close(): Promise<void>
}

export interface StorageDomainLike {
  open(spec: unknown): Promise<StorageDomainHandleLike>
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readSubprocess(value: unknown): SubprocessLike | undefined {
  if (!isRecord(value)) return undefined
  if (typeof value.resolveExecutable !== 'function' || typeof value.spawn !== 'function') {
    return undefined
  }
  return value as unknown as SubprocessLike
}

export function readConnection(value: unknown): ConnectionLike | undefined {
  if (!isRecord(value)) return undefined
  const fetch = value.fetch
  if (!isRecord(fetch) || typeof fetch.register !== 'function') return undefined
  return value as unknown as ConnectionLike
}

export function readSkillRegistry(value: unknown): SkillRegistryLike | undefined {
  if (!isRecord(value)) return undefined
  if (typeof value.register !== 'function' || typeof value.list !== 'function') return undefined
  return value as unknown as SkillRegistryLike
}

export function readStorageDomain(value: unknown): StorageDomainLike | undefined {
  if (!isRecord(value) || typeof value.open !== 'function') return undefined
  return value as unknown as StorageDomainLike
}
