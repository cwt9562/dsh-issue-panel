/** 快照缓存：持久化最近成功快照，按 TTL 命中，刷新失败回退旧快照。 */
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

import { buildIssueViews, withLinkedChildren } from '../core/stage.ts'
import type { IssueView, WorkItem, WorkflowSnapshot } from '../protocol/workflow.ts'
import { readTrackerDeclaration } from './tracker-doc.ts'

export const SNAPSHOT_CACHE_TTL_MS = 60 * 60 * 1000
export const SNAPSHOT_CACHE_LIMIT = 50
export const SNAPSHOT_CACHE_SCHEMA_VERSION = 1 as const

/** 持久化的最近一次成功快照；保存归一化数据，阶段与关系在读取时重新推导。 */
export interface CachedSnapshotRecord {
  readonly schemaVersion: typeof SNAPSHOT_CACHE_SCHEMA_VERSION
  readonly workspaceRoot: string
  readonly trackerFingerprint: string
  readonly backend: 'github' | 'gitea'
  readonly repo: string | null
  readonly viewer: string | null
  readonly fetchedAt: number
  readonly warnings: readonly string[]
  readonly items: readonly WorkItem[]
}

/** 缓存持久层的最小接口；具体存储由 DSH storageDomain 适配。 */
export interface SnapshotPersistence {
  get(key: string): Promise<CachedSnapshotRecord | undefined>
  put(key: string, record: CachedSnapshotRecord): Promise<void>
  delete(key: string): Promise<void>
  entries(): Promise<readonly { readonly key: string; readonly fetchedAt: number }[]>
}

export interface SnapshotCacheOptions {
  readonly loadLive: (workspaceRoot: string) => Promise<WorkflowSnapshot>
  readonly persistence?: SnapshotPersistence
  readonly now?: () => number
  readonly ttlMs?: number
  readonly maxWorkspaces?: number
  readonly trackerFingerprint?: (workspaceRoot: string) => Promise<string>
}

export interface SnapshotCacheRequest {
  readonly force?: boolean
}

export interface SnapshotCacheService {
  get(workspaceRoot: string, request?: SnapshotCacheRequest): Promise<WorkflowSnapshot>
  refreshLive(workspaceRoot: string): Promise<WorkflowSnapshot>
  invalidate(workspaceRoot: string): Promise<void>
  setPersistence(persistence: SnapshotPersistence | undefined): void
}

interface CacheState {
  readonly loadLive: (workspaceRoot: string) => Promise<WorkflowSnapshot>
  readonly now: () => number
  readonly ttlMs: number
  readonly maxWorkspaces: number
  readonly fingerprintOf: (workspaceRoot: string) => Promise<string>
  readonly records: Map<string, CachedSnapshotRecord>
  readonly inFlight: Map<string, Promise<WorkflowSnapshot>>
  readonly invalidated: Set<string>
  persistence: SnapshotPersistence | undefined
}

interface CacheTarget {
  readonly workspaceRoot: string
  readonly normalizedRoot: string
  readonly key: string
}

export function createSnapshotCache(options: SnapshotCacheOptions): SnapshotCacheService {
  const state: CacheState = {
    loadLive: options.loadLive,
    now: options.now ?? Date.now,
    ttlMs: options.ttlMs ?? SNAPSHOT_CACHE_TTL_MS,
    maxWorkspaces: options.maxWorkspaces ?? SNAPSHOT_CACHE_LIMIT,
    fingerprintOf: options.trackerFingerprint ?? trackerFingerprint,
    records: new Map(),
    inFlight: new Map(),
    invalidated: new Set(),
    persistence: options.persistence,
  }
  return {
    get: (workspaceRoot, request) => getSnapshot(state, workspaceRoot, request),
    refreshLive: (workspaceRoot) => refreshLiveSnapshot(state, workspaceRoot),
    invalidate: (workspaceRoot) => invalidateSnapshot(state, workspaceRoot),
    setPersistence(next) {
      state.persistence = next
    },
  }
}

async function getSnapshot(
  state: CacheState,
  workspaceRoot: string,
  request?: SnapshotCacheRequest,
): Promise<WorkflowSnapshot> {
  const target = targetOf(workspaceRoot)
  const { normalizedRoot, key } = target
  const force = request?.force === true
  const fingerprint = await state.fingerprintOf(workspaceRoot)
  let record = state.records.get(normalizedRoot)
  if (record === undefined || force || !isFresh(record, state.now(), state.ttlMs)) {
    if (!state.invalidated.has(normalizedRoot)) {
      const stored = await readPersisted(state, key)
      if (stored !== undefined && (record === undefined || stored.fetchedAt > record.fetchedAt)) {
        record = stored
        remember(state, normalizedRoot, stored)
      }
    }
  }
  if (record !== undefined && record.trackerFingerprint !== fingerprint) {
    await forget(state, normalizedRoot, key)
    record = undefined
  }
  if (!force && record !== undefined && isFresh(record, state.now(), state.ttlMs)) {
    return snapshotFromRecord(record, workspaceRoot)
  }
  try {
    return await fetchLive(state, target, fingerprint)
  } catch (error: unknown) {
    if (record === undefined) throw error
    return snapshotFromRecord(record, workspaceRoot, refreshFailedWarning(record.fetchedAt, error))
  }
}

async function refreshLiveSnapshot(
  state: CacheState,
  workspaceRoot: string,
): Promise<WorkflowSnapshot> {
  const target = targetOf(workspaceRoot)
  const fingerprint = await state.fingerprintOf(workspaceRoot)
  return fetchLive(state, target, fingerprint)
}

async function invalidateSnapshot(state: CacheState, workspaceRoot: string): Promise<void> {
  const target = targetOf(workspaceRoot)
  await forget(state, target.normalizedRoot, target.key)
}

function fetchLive(
  state: CacheState,
  target: CacheTarget,
  fingerprint: string,
): Promise<WorkflowSnapshot> {
  const { workspaceRoot, normalizedRoot, key } = target
  const running = state.inFlight.get(normalizedRoot)
  if (running !== undefined) return running
  const promise = (async (): Promise<WorkflowSnapshot> => {
    const live = await state.loadLive(workspaceRoot)
    const fresh: WorkflowSnapshot = { ...live, fromCache: false }
    const backend = fresh.backend
    if (backend !== 'local') {
      state.invalidated.delete(normalizedRoot)
      const record = recordFromSnapshot(fresh, backend, normalizedRoot, fingerprint)
      remember(state, normalizedRoot, record)
      await persist(state, key, record)
    }
    return fresh
  })()
  const tracked = promise.then(
    (value) => {
      if (state.inFlight.get(normalizedRoot) === tracked) state.inFlight.delete(normalizedRoot)
      return value
    },
    (error: unknown) => {
      if (state.inFlight.get(normalizedRoot) === tracked) state.inFlight.delete(normalizedRoot)
      throw error
    },
  )
  state.inFlight.set(normalizedRoot, tracked)
  return tracked
}

function remember(state: CacheState, root: string, record: CachedSnapshotRecord): void {
  const current = state.records.get(root)
  if (current === undefined || record.fetchedAt >= current.fetchedAt)
    state.records.set(root, record)
  pruneMemory(state.records, state.maxWorkspaces, root)
}

async function forget(state: CacheState, root: string, key: string): Promise<void> {
  state.records.delete(root)
  if (state.persistence === undefined) return
  try {
    await state.persistence.delete(key)
    state.invalidated.delete(root)
  } catch {
    // 持久层清理失败不影响本次读取；内存条目已经移除。
    state.invalidated.add(root)
  }
}

async function readPersisted(
  state: CacheState,
  key: string,
): Promise<CachedSnapshotRecord | undefined> {
  if (state.persistence === undefined) return undefined
  try {
    const record = await state.persistence.get(key)
    return record?.schemaVersion === SNAPSHOT_CACHE_SCHEMA_VERSION ? record : undefined
  } catch {
    return undefined
  }
}

async function persist(
  state: CacheState,
  key: string,
  record: CachedSnapshotRecord,
): Promise<void> {
  const persistence = state.persistence
  if (persistence === undefined) return
  try {
    await persistence.put(key, record)
    await prunePersisted(persistence, state.maxWorkspaces, key)
  } catch {
    // 持久层失败不阻断用户请求，内存缓存仍然有效。
  }
}

function normalizeWorkspaceRoot(workspaceRoot: string): string {
  return resolve(workspaceRoot)
}

function targetOf(workspaceRoot: string): CacheTarget {
  const normalizedRoot = normalizeWorkspaceRoot(workspaceRoot)
  return { workspaceRoot, normalizedRoot, key: cacheKey(normalizedRoot) }
}

function cacheKey(normalizedRoot: string): string {
  return createHash('sha256').update(normalizedRoot).digest('hex')
}

function isFresh(record: CachedSnapshotRecord, current: number, ttlMs: number): boolean {
  return current - record.fetchedAt < ttlMs
}

async function trackerFingerprint(workspaceRoot: string): Promise<string> {
  const content = await readTrackerDeclaration(workspaceRoot)
  return content === undefined ? 'missing' : createHash('sha256').update(content).digest('hex')
}

function recordFromSnapshot(
  snapshot: WorkflowSnapshot,
  backend: 'github' | 'gitea',
  workspaceRoot: string,
  fingerprint: string,
): CachedSnapshotRecord {
  return {
    schemaVersion: SNAPSHOT_CACHE_SCHEMA_VERSION,
    workspaceRoot,
    trackerFingerprint: fingerprint,
    backend,
    repo: snapshot.repo,
    viewer: snapshot.viewer,
    fetchedAt: snapshot.fetchedAt,
    warnings: [...snapshot.warnings],
    items: snapshot.items.map(toWorkItem),
  }
}

function toWorkItem(item: IssueView): WorkItem {
  return {
    key: item.key,
    ref: item.ref,
    number: item.number,
    title: item.title,
    url: item.url,
    body: item.body,
    state: item.state,
    labels: item.labels,
    milestone: item.milestone,
    author: item.author,
    assignees: item.assignees,
    parent: item.parent,
    children: [],
    blockedCount: item.blockedCount,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    closedAt: item.closedAt,
    source: item.source,
    localStatus: item.localStatus,
    records: item.records,
    prs: item.prs,
  }
}

function snapshotFromRecord(
  record: CachedSnapshotRecord,
  workspaceRoot: string,
  warning?: string,
): WorkflowSnapshot {
  const items = buildIssueViews(withLinkedChildren(record.items), record.viewer)
  return {
    workspaceRoot,
    backend: record.backend,
    repo: record.repo,
    viewer: record.viewer,
    items,
    fetchedAt: record.fetchedAt,
    warnings: warning === undefined ? [...record.warnings] : [...record.warnings, warning],
    fromCache: true,
  }
}

function refreshFailedWarning(fetchedAt: number, error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error)
  return `刷新失败，显示的是 ${new Date(fetchedAt).toISOString()} 读取的缓存：${detail}`
}

function pruneMemory(
  records: Map<string, CachedSnapshotRecord>,
  maxWorkspaces: number,
  keepRoot: string,
): void {
  if (records.size <= maxWorkspaces) return
  const candidates = [...records.entries()]
    .filter(([root]) => root !== keepRoot)
    .sort((left, right) => left[1].fetchedAt - right[1].fetchedAt)
  for (const [root] of candidates.slice(0, records.size - maxWorkspaces)) records.delete(root)
}

async function prunePersisted(
  persistence: SnapshotPersistence,
  maxWorkspaces: number,
  keepKey: string,
): Promise<void> {
  if (maxWorkspaces <= 0) return
  let entries: readonly { readonly key: string; readonly fetchedAt: number }[]
  try {
    entries = await persistence.entries()
  } catch {
    return
  }
  if (entries.length <= maxWorkspaces) return
  const candidates = entries
    .filter((entry) => entry.key !== keepKey)
    .sort((left, right) => left.fetchedAt - right.fetchedAt)
  for (const entry of candidates.slice(0, entries.length - maxWorkspaces)) {
    try {
      await persistence.delete(entry.key)
    } catch {
      // 单条清理失败不妨碍后续操作。
    }
  }
}
