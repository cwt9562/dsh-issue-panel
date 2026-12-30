/** DSH storageDomain 持久层：用 zod 校验缓存记录，坏记录由存储层备份跳过。 */
import { z } from 'zod'

import type { StorageDomainLike, StorageTableLike } from './dsh-types.ts'
import { SNAPSHOT_CACHE_SCHEMA_VERSION, type SnapshotPersistence } from './snapshot-cache.ts'

export const SNAPSHOT_CACHE_DOMAIN = 'dsh_issue_panel_snapshots'
export const SNAPSHOT_CACHE_TABLE = 'snapshots'

const reviewSchema = z.object({
  login: z.string(),
  state: z.enum(['approved', 'changes-requested', 'commented', 'dismissed', 'other']),
  commitSha: z.string(),
  submittedAt: z.string(),
})

const pullRequestSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  url: z.string(),
  state: z.enum(['open', 'closed', 'merged']),
  isDraft: z.boolean(),
  headSha: z.string(),
  headRefName: z.string().nullable(),
  baseRefName: z.string().nullable(),
  author: z.string().nullable(),
  mergedAt: z.string().nullable(),
  requestedReviewers: z.array(z.string()),
  reviews: z.array(reviewSchema),
  closingIssues: z.array(z.number().int()),
  additions: z.number(),
  deletions: z.number(),
  changedFiles: z.number(),
  checks: z.string().nullable(),
  reviewDecision: z.string().nullable(),
})

const localRecordSchema = z.object({
  kind: z.enum(['handoff', 'acceptance']),
  at: z.string(),
  changed: z.array(z.string()),
  evidence: z.array(z.string()),
  verdict: z.enum(['accepted', 'rejected']).nullable(),
  by: z.string().nullable(),
  note: z.string().nullable(),
})

const workItemSchema = z.object({
  key: z.string(),
  ref: z.string(),
  number: z.number().int().nullable(),
  title: z.string(),
  url: z.string().nullable(),
  body: z.string(),
  state: z.enum(['open', 'closed']),
  labels: z.array(z.string()),
  milestone: z.string().nullable(),
  author: z.string().nullable(),
  assignees: z.array(z.string()),
  parent: z.string().nullable(),
  children: z.array(z.string()),
  blockedCount: z.number(),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  source: z.enum(['github', 'local', 'gitea']),
  localStatus: z.string().nullable(),
  records: z.array(localRecordSchema),
  prs: z.array(pullRequestSchema),
})

export const cachedSnapshotRecordSchema = z.object({
  schemaVersion: z.literal(SNAPSHOT_CACHE_SCHEMA_VERSION),
  workspaceRoot: z.string(),
  trackerFingerprint: z.string(),
  backend: z.enum(['github', 'gitea']),
  repo: z.string().nullable(),
  viewer: z.string().nullable(),
  fetchedAt: z.number(),
  warnings: z.array(z.string()),
  items: z.array(workItemSchema),
})

const DOMAIN_SPEC = {
  name: SNAPSHOT_CACHE_DOMAIN,
  version: 1,
  layout: 'per-record',
  invalidRecords: 'backup-and-skip',
  tables: { [SNAPSHOT_CACHE_TABLE]: { valueSchema: cachedSnapshotRecordSchema } },
}

export interface DshSnapshotPersistence extends SnapshotPersistence {
  close(): Promise<void>
}

/** 把 DSH storageDomain 适配成快照缓存持久层；首次使用时才打开域。 */
export function createDshSnapshotPersistence(
  storageDomain: StorageDomainLike,
): DshSnapshotPersistence {
  let domainPromise:
    Promise<{ table(name: string): StorageTableLike; close(): Promise<void> }> | undefined

  const domain = (): Promise<{ table(name: string): StorageTableLike; close(): Promise<void> }> => {
    domainPromise ??= storageDomain.open(DOMAIN_SPEC).catch((error: unknown) => {
      domainPromise = undefined
      throw error
    })
    return domainPromise
  }
  const table = async (): Promise<StorageTableLike> => (await domain()).table(SNAPSHOT_CACHE_TABLE)

  return {
    async get(key) {
      const value = (await table()).get(key)
      if (value === undefined) return undefined
      const parsed = cachedSnapshotRecordSchema.safeParse(value)
      return parsed.success ? parsed.data : undefined
    },
    async put(key, record) {
      await (await table()).put(key, record)
    },
    async delete(key) {
      await (await table()).delete(key)
    },
    async entries() {
      const rows = [...(await table()).entries()]
      const entries: { key: string; fetchedAt: number }[] = []
      for (const [key, value] of rows) {
        const parsed = cachedSnapshotRecordSchema.safeParse(value)
        if (parsed.success) entries.push({ key, fetchedAt: parsed.data.fetchedAt })
      }
      return entries
    },
    async close() {
      const pending = domainPromise
      domainPromise = undefined
      if (pending === undefined) return
      try {
        await (await pending).close()
      } catch {
        // 域不可用时关闭失败无需再报错。
      }
    },
  }
}
