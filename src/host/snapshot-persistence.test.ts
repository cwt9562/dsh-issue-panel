/** DSH storageDomain 持久层适配器与缓存记录 schema 测试。 */
import { describe, expect, it } from 'vitest'

import type { StorageDomainHandleLike, StorageDomainLike, StorageTableLike } from './dsh-types.ts'
import type { CachedSnapshotRecord } from './snapshot-cache.ts'
import {
  cachedSnapshotRecordSchema,
  createDshSnapshotPersistence,
  SNAPSHOT_CACHE_DOMAIN,
  SNAPSHOT_CACHE_TABLE,
} from './snapshot-persistence.ts'

function record(overrides: Partial<CachedSnapshotRecord> = {}): CachedSnapshotRecord {
  return {
    schemaVersion: 1,
    workspaceRoot: 'C:\\work\\demo',
    trackerFingerprint: 'fp',
    backend: 'github',
    repo: 'owner/repo',
    viewer: 'alice',
    fetchedAt: 123,
    warnings: ['提示'],
    items: [
      {
        key: 'github:1',
        ref: '#1',
        number: 1,
        title: '演示',
        url: 'https://example.test/issues/1',
        body: '正文',
        state: 'open',
        labels: ['enhancement'],
        milestone: 'M1',
        author: 'alice',
        assignees: ['bob'],
        parent: null,
        children: [],
        blockedCount: 0,
        createdAt: null,
        updatedAt: null,
        closedAt: null,
        source: 'github',
        localStatus: null,
        records: [],
        prs: [
          {
            number: 7,
            title: 'PR',
            url: 'https://example.test/pull/7',
            state: 'open',
            isDraft: false,
            headSha: 'abc',
            headRefName: 'feat',
            baseRefName: 'main',
            author: 'alice',
            mergedAt: null,
            requestedReviewers: [],
            reviews: [
              {
                login: 'bob',
                state: 'approved',
                commitSha: 'abc',
                submittedAt: '2026-01-01T00:00:00Z',
              },
            ],
            closingIssues: [1],
            additions: 1,
            deletions: 2,
            changedFiles: 3,
            checks: 'SUCCESS',
            reviewDecision: null,
          },
        ],
      },
    ],
    ...overrides,
  }
}

interface FakeTable extends StorageTableLike {
  readonly records: Map<string, unknown>
}

function fakeStorageDomain(state: { openCount: number; closeCount: number; failOpen: boolean }) {
  const specs: unknown[] = []
  const tables: FakeTable[] = []
  const storageDomain: StorageDomainLike = {
    open(spec) {
      state.openCount += 1
      if (state.failOpen) return Promise.reject(new Error('backend-not-found'))
      specs.push(spec)
      const records = new Map<string, unknown>()
      const table: FakeTable = {
        records,
        get: (key) => records.get(key),
        entries: () => records.entries(),
        put: (key, value) => {
          records.set(key, value)
          return Promise.resolve()
        },
        delete: (key) => Promise.resolve(records.delete(key)),
      }
      tables.push(table)
      const handle: StorageDomainHandleLike = {
        table: (name) => {
          expect(name).toBe(SNAPSHOT_CACHE_TABLE)
          return table
        },
        close: () => {
          state.closeCount += 1
          return Promise.resolve()
        },
      }
      return Promise.resolve(handle)
    },
  }
  return { storageDomain, specs, tables }
}

describe('cachedSnapshotRecordSchema', () => {
  it('接受完整记录并拒绝版本不符、缺字段或损坏的工单', () => {
    const valid = record()
    expect(cachedSnapshotRecordSchema.safeParse(valid).success).toBe(true)
    expect(cachedSnapshotRecordSchema.safeParse({ ...valid, schemaVersion: 2 }).success).toBe(false)
    expect(cachedSnapshotRecordSchema.safeParse({ ...valid, items: undefined }).success).toBe(false)
    const corruptItem = { ...valid, items: [{ ...valid.items[0], key: 42 }] }
    expect(cachedSnapshotRecordSchema.safeParse(corruptItem).success).toBe(false)
  })
})

describe('createDshSnapshotPersistence', () => {
  it('以 per-record 域和备份跳过坏记录的方式打开，并完成读写删与枚举', async () => {
    const state = { openCount: 0, closeCount: 0, failOpen: false }
    const fake = fakeStorageDomain(state)
    const persistence = createDshSnapshotPersistence(fake.storageDomain)
    const value = record()
    await persistence.put('key-a', value)
    expect(fake.specs).toHaveLength(1)
    expect(fake.specs[0]).toMatchObject({
      name: SNAPSHOT_CACHE_DOMAIN,
      version: 1,
      layout: 'per-record',
      invalidRecords: 'backup-and-skip',
    })
    await expect(persistence.get('key-a')).resolves.toEqual(value)
    await expect(persistence.entries()).resolves.toEqual([{ key: 'key-a', fetchedAt: 123 }])
    await persistence.delete('key-a')
    await expect(persistence.get('key-a')).resolves.toBeUndefined()
    await persistence.close()
    expect(state.closeCount).toBe(1)
  })

  it('忽略存储里未通过 schema 的记录', async () => {
    const state = { openCount: 0, closeCount: 0, failOpen: false }
    const fake = fakeStorageDomain(state)
    const persistence = createDshSnapshotPersistence(fake.storageDomain)
    await persistence.put('good', record())
    fake.tables[0]?.records.set('bad', { schemaVersion: 2 })
    await expect(persistence.get('bad')).resolves.toBeUndefined()
    await expect(persistence.entries()).resolves.toEqual([{ key: 'good', fetchedAt: 123 }])
  })

  it('打开失败会抛错，下一次调用会重试打开', async () => {
    const state = { openCount: 0, closeCount: 0, failOpen: true }
    const fake = fakeStorageDomain(state)
    const persistence = createDshSnapshotPersistence(fake.storageDomain)
    await expect(persistence.get('key')).rejects.toThrow('backend-not-found')
    state.failOpen = false
    await expect(persistence.entries()).resolves.toEqual([])
    expect(state.openCount).toBe(2)
  })
})
