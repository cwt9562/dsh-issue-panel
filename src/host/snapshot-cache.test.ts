/** Host 快照缓存行为：TTL、强制刷新、失败回退、持久化恢复与失效。 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { IssueView, StageInfo, WorkItem, WorkflowSnapshot } from '../protocol/workflow.ts'
import {
  createSnapshotCache,
  SNAPSHOT_CACHE_LIMIT,
  SNAPSHOT_CACHE_SCHEMA_VERSION,
  SNAPSHOT_CACHE_TTL_MS,
  type CachedSnapshotRecord,
  type SnapshotPersistence,
} from './snapshot-cache.ts'

const ROOT = '/work/demo'
const OTHER_ROOT = '/work/other'

function derived(): StageInfo {
  return {
    stage: 'ready',
    primarySkill: 'flow-impl',
    skillOptions: [],
    disabledSkills: [],
    reasons: [],
    blocked: false,
    rejected: false,
  }
}

function workItem(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    key: 'github:1',
    ref: '#1',
    number: 1,
    title: '示例工单',
    url: 'https://example.test/issues/1',
    body: '正文',
    state: 'open',
    labels: [],
    milestone: null,
    author: 'alice',
    assignees: [],
    parent: null,
    children: [],
    blockedCount: 0,
    createdAt: null,
    updatedAt: null,
    closedAt: null,
    source: 'github',
    localStatus: null,
    records: [],
    prs: [],
    ...overrides,
  }
}

function issueView(overrides: Partial<IssueView> = {}): IssueView {
  return {
    ...workItem(),
    derived: derived(),
    childClosed: 0,
    childTotal: 0,
    needsMe: false,
    ...overrides,
  }
}

function snapshot(
  root: string,
  items: readonly IssueView[],
  fetchedAt: number,
  overrides: Partial<WorkflowSnapshot> = {},
): WorkflowSnapshot {
  return {
    workspaceRoot: root,
    backend: 'github',
    repo: 'owner/repo',
    viewer: 'alice',
    items,
    fetchedAt,
    warnings: [],
    fromCache: false,
    ...overrides,
  }
}

interface MemoryPersistence extends SnapshotPersistence {
  readonly store: Map<string, CachedSnapshotRecord>
}

function memoryPersistence(): MemoryPersistence {
  const store = new Map<string, CachedSnapshotRecord>()
  return {
    store,
    get: (key) => Promise.resolve(store.get(key)),
    put: (key, record) => {
      store.set(key, record)
      return Promise.resolve()
    },
    delete: (key) => {
      store.delete(key)
      return Promise.resolve()
    },
    entries: () =>
      Promise.resolve(
        [...store.entries()].map(([key, record]) => ({ key, fetchedAt: record.fetchedAt })),
      ),
  }
}

function setup(
  options: {
    readonly persistence?: SnapshotPersistence
    readonly ttlMs?: number
    readonly maxWorkspaces?: number
    readonly fingerprint?: () => Promise<string>
  } = {},
) {
  let now = 1_000
  let liveCalls = 0
  let fail = false
  let fetchedAt = now
  const cache = createSnapshotCache({
    loadLive: (root) => {
      liveCalls += 1
      if (fail) return Promise.reject(new Error('远程不可用'))
      return Promise.resolve(snapshot(root, [issueView()], fetchedAt))
    },
    ...(options.persistence === undefined ? {} : { persistence: options.persistence }),
    ...(options.ttlMs === undefined ? {} : { ttlMs: options.ttlMs }),
    ...(options.maxWorkspaces === undefined ? {} : { maxWorkspaces: options.maxWorkspaces }),
    now: () => now,
    trackerFingerprint: options.fingerprint ?? (() => Promise.resolve('fp')),
  })
  return {
    cache,
    advance: (ms: number) => {
      now += ms
      fetchedAt = now
    },
    failNext: (value: boolean) => {
      fail = value
    },
    liveCalls: () => liveCalls,
  }
}

describe('snapshot cache', () => {
  it('TTL 内命中缓存不调用实时读取，过期后再读取', async () => {
    const { cache, advance, liveCalls } = setup({ ttlMs: 1_000 })
    const first = await cache.get(ROOT)
    expect(first.fromCache).toBe(false)
    expect(liveCalls()).toBe(1)

    advance(999)
    const second = await cache.get(ROOT)
    expect(second.fromCache).toBe(true)
    expect(second.fetchedAt).toBe(1_000)
    expect(liveCalls()).toBe(1)

    advance(1)
    const third = await cache.get(ROOT)
    expect(third.fromCache).toBe(false)
    expect(third.fetchedAt).toBe(2_000)
    expect(liveCalls()).toBe(2)
  })

  it('默认 TTL 是 1 小时、结构版本为 1、默认上限是 50 个工作区', () => {
    expect(SNAPSHOT_CACHE_TTL_MS).toBe(60 * 60 * 1000)
    expect(SNAPSHOT_CACHE_SCHEMA_VERSION).toBe(1)
    expect(SNAPSHOT_CACHE_LIMIT).toBe(50)
  })

  it('force 跳过有效缓存并更新 fetchedAt', async () => {
    const { cache, advance, liveCalls } = setup()
    await cache.get(ROOT)
    advance(100)
    const forced = await cache.get(ROOT, { force: true })
    expect(forced.fromCache).toBe(false)
    expect(forced.fetchedAt).toBe(1_100)
    expect(liveCalls()).toBe(2)
  })

  it('过期后远程失败时返回旧快照并带刷新失败与读取时间的警告', async () => {
    const { cache, advance, failNext, liveCalls } = setup()
    await cache.get(ROOT)
    advance(SNAPSHOT_CACHE_TTL_MS)
    failNext(true)
    const fallback = await cache.get(ROOT)
    expect(liveCalls()).toBe(2)
    expect(fallback.fromCache).toBe(true)
    expect(fallback.fetchedAt).toBe(1_000)
    expect(fallback.warnings.join('\n')).toContain('刷新失败')
    expect(fallback.warnings.join('\n')).toContain(new Date(1_000).toISOString())
  })

  it('强制刷新失败时也回退到有效缓存而不抛错', async () => {
    const { cache, failNext, liveCalls } = setup()
    await cache.get(ROOT)
    failNext(true)
    const fallback = await cache.get(ROOT, { force: true })
    expect(liveCalls()).toBe(2)
    expect(fallback.fromCache).toBe(true)
    expect(fallback.warnings.join('\n')).toContain('刷新失败')
  })

  it('没有缓存时远程失败直接抛错', async () => {
    const { cache, failNext } = setup()
    failNext(true)
    await expect(cache.get(ROOT)).rejects.toThrow('远程不可用')
  })

  it('持久缓存跨实例恢复，并重新推导阶段与子票关系', async () => {
    const persistence = memoryPersistence()
    const items = [
      issueView({ key: 'github:1', number: 1, children: ['github:2'] }),
      issueView({ key: 'github:2', number: 2, parent: 'github:1' }),
      issueView({ key: 'github:3', number: 3, labels: ['ready-for-agent'] }),
    ]
    const first = createSnapshotCache({
      loadLive: (root) => Promise.resolve(snapshot(root, items, 1_000)),
      persistence,
      now: () => 1_500,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    await first.get(ROOT)
    const stored = [...persistence.store.values()][0]
    expect(stored?.schemaVersion).toBe(1)
    expect(stored?.items[0]).not.toHaveProperty('derived')
    expect(stored?.items[0]?.children).toEqual([])

    const restored = createSnapshotCache({
      loadLive: () => Promise.reject(new Error('不应远程读取')),
      persistence,
      now: () => 1_500,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    const result = await restored.get(ROOT)
    expect(result.fromCache).toBe(true)
    expect(result.fetchedAt).toBe(1_000)
    expect(result.items[0]?.derived.stage).toBe('umbrella')
    expect(result.items[0]?.children).toEqual(['github:2'])
    expect(result.items[0]?.childTotal).toBe(1)
    expect(result.items.find((item) => item.key === 'github:3')?.needsMe).toBe(true)
  })

  it('持久缓存里的结构版本不匹配时忽略旧记录并回退实时读取', async () => {
    const stale = {
      schemaVersion: 2,
      workspaceRoot: ROOT,
      trackerFingerprint: 'fp',
      backend: 'github',
      repo: 'owner/repo',
      viewer: 'alice',
      fetchedAt: 1_000,
      warnings: [],
      items: [],
    } as unknown as CachedSnapshotRecord
    const fake: SnapshotPersistence = {
      get: () => Promise.resolve(stale),
      put: () => Promise.resolve(),
      delete: () => Promise.resolve(),
      entries: () => Promise.resolve([]),
    }
    const { cache, liveCalls } = setup({ persistence: fake })
    const result = await cache.get(ROOT)
    expect(result.fromCache).toBe(false)
    expect(liveCalls()).toBe(1)
  })

  it('后端声明文档指纹变化使缓存失效', async () => {
    const persistence = memoryPersistence()
    let fingerprint = 'a'
    const { cache, liveCalls } = setup({
      persistence,
      fingerprint: () => Promise.resolve(fingerprint),
    })
    await cache.get(ROOT)
    fingerprint = 'b'
    const result = await cache.get(ROOT)
    expect(result.fromCache).toBe(false)
    expect(liveCalls()).toBe(2)
    expect(persistence.store.size).toBe(1)
  })

  it('本地 Markdown 后端不读缓存也不写持久缓存', async () => {
    const persistence = memoryPersistence()
    let liveCalls = 0
    const cache = createSnapshotCache({
      loadLive: (root) => {
        liveCalls += 1
        return Promise.resolve(snapshot(root, [issueView()], 1_000, { backend: 'local' }))
      },
      persistence,
      now: () => 1_000,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    await cache.get(ROOT)
    const second = await cache.get(ROOT)
    expect(liveCalls).toBe(2)
    expect(second.fromCache).toBe(false)
    expect(persistence.store.size).toBe(0)
  })

  it('不同工作区互相隔离，同一工作区并发加载合并为一次读取', async () => {
    let release!: (value: WorkflowSnapshot) => void
    let calls = 0
    const cache = createSnapshotCache({
      loadLive: () => {
        calls += 1
        return new Promise<WorkflowSnapshot>((resolve) => {
          release = resolve
        })
      },
      now: () => 1_000,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    const first = cache.get(ROOT)
    const second = cache.get(ROOT)
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toBe(1)
    release(snapshot(ROOT, [issueView()], 1_000))
    const [a, b] = await Promise.all([first, second])
    expect(a.fromCache).toBe(false)
    expect(b.fromCache).toBe(false)

    release = () => undefined
    const other = cache.get(OTHER_ROOT)
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toBe(2)
    release(snapshot(OTHER_ROOT, [issueView()], 1_000))
    await other
    await cache.get(ROOT)
    expect(calls).toBe(2)
  })

  it('持久缓存最多保留指定数量的工作区并淘汰最久未更新的条目', async () => {
    const persistence = memoryPersistence()
    const { cache, advance } = setup({ persistence, maxWorkspaces: 2 })
    await cache.get('/work/a')
    advance(10)
    await cache.get('/work/b')
    advance(10)
    await cache.get('/work/c')
    const roots = [...persistence.store.values()].map((record) => record.workspaceRoot)
    expect(roots).toContain(resolve('/work/c'))
    expect(roots).toContain(resolve('/work/b'))
    expect(roots).not.toContain(resolve('/work/a'))
    expect(persistence.store.size).toBe(2)
  })

  it('持久层读写报错不影响返回实时数据与内存缓存', async () => {
    const broken: SnapshotPersistence = {
      get: () => Promise.reject(new Error('磁盘读失败')),
      put: () => Promise.reject(new Error('磁盘写失败')),
      delete: () => Promise.reject(new Error('磁盘删失败')),
      entries: () => Promise.reject(new Error('磁盘枚举失败')),
    }
    const { cache, liveCalls } = setup({ persistence: broken })
    const first = await cache.get(ROOT)
    expect(first.fromCache).toBe(false)
    const second = await cache.get(ROOT)
    expect(second.fromCache).toBe(true)
    expect(liveCalls()).toBe(1)
  })

  it('refreshLive 强制实时读取并更新缓存，失败时不回退', async () => {
    const { cache, advance, failNext, liveCalls } = setup()
    await cache.get(ROOT)
    advance(100)
    const refreshed = await cache.refreshLive(ROOT)
    expect(refreshed.fromCache).toBe(false)
    expect(refreshed.fetchedAt).toBe(1_100)
    expect(liveCalls()).toBe(2)
    advance(100)
    const cached = await cache.get(ROOT)
    expect(cached.fromCache).toBe(true)
    expect(cached.fetchedAt).toBe(1_100)
    failNext(true)
    await expect(cache.refreshLive(ROOT)).rejects.toThrow('远程不可用')
    const stillCached = await cache.get(ROOT)
    expect(stillCached.fromCache).toBe(true)
    expect(stillCached.fetchedAt).toBe(1_100)
  })

  it('invalidate 清掉内存与持久记录，下一次重新远程读取', async () => {
    const persistence = memoryPersistence()
    const { cache, liveCalls } = setup({ persistence })
    await cache.get(ROOT)
    await cache.invalidate(ROOT)
    expect(persistence.store.size).toBe(0)
    const next = await cache.get(ROOT)
    expect(next.fromCache).toBe(false)
    expect(liveCalls()).toBe(2)
  })

  it('写路径与普通强制加载共享同一在途实时读取', async () => {
    let resolveLive!: (value: WorkflowSnapshot) => void
    let calls = 0
    const cache = createSnapshotCache({
      loadLive: () => {
        calls += 1
        return new Promise<WorkflowSnapshot>((resolve) => {
          resolveLive = resolve
        })
      },
      now: () => 1_000,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    const early = cache.get(ROOT, { force: true })
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toBe(1)

    const later = cache.refreshLive(ROOT)
    await Promise.resolve()
    await Promise.resolve()
    expect(calls).toBe(1)

    resolveLive(snapshot(ROOT, [issueView({ title: '新' })], 1_000))
    const [first, second] = await Promise.all([early, later])
    expect(first.fromCache).toBe(false)
    expect(second.fromCache).toBe(false)
    expect(calls).toBe(1)

    const cached = await cache.get(ROOT)
    expect(cached.fromCache).toBe(true)
    expect(cached.items[0]?.title).toBe('新')
  })

  it('持久层删除失败时旧缓存不会在 TTL 内被重新读回', async () => {
    const backing = memoryPersistence()
    let now = 1_000
    let calls = 0
    let deleteFails = false
    const flaky: SnapshotPersistence = {
      get: (key) => backing.get(key),
      put: (key, record) => backing.put(key, record),
      delete: (key) => (deleteFails ? Promise.reject(new Error('删除失败')) : backing.delete(key)),
      entries: () => backing.entries(),
    }
    const cache = createSnapshotCache({
      loadLive: (root) => {
        calls += 1
        return Promise.resolve(
          snapshot(root, [issueView({ title: calls === 1 ? '旧' : '新' })], now),
        )
      },
      persistence: flaky,
      now: () => now,
      trackerFingerprint: () => Promise.resolve('fp'),
    })
    const first = await cache.get(ROOT)
    expect(first.fromCache).toBe(false)
    deleteFails = true
    await cache.invalidate(ROOT)
    now = 1_100
    const next = await cache.get(ROOT)
    expect(next.fromCache).toBe(false)
    expect(next.items[0]?.title).toBe('新')
    expect(next.fetchedAt).toBe(1_100)
    expect(calls).toBe(2)
  })

  it('真实工作区的工单后端声明文档变化会使缓存立即失效', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-cache-doc-'))
    try {
      await mkdir(join(root, 'docs', 'agents'), { recursive: true })
      const doc = join(root, 'docs', 'agents', 'issue-tracker.md')
      await writeFile(doc, '# Issue tracker: GitHub\n', 'utf8')
      let calls = 0
      const cache = createSnapshotCache({
        loadLive: (workspaceRoot) => {
          calls += 1
          return Promise.resolve(snapshot(workspaceRoot, [issueView()], 1_000))
        },
        now: () => 1_000,
      })
      await cache.get(root)
      const cached = await cache.get(root)
      expect(cached.fromCache).toBe(true)

      await writeFile(doc, '# Issue tracker: Gitea\n', 'utf8')
      const refreshed = await cache.get(root)
      expect(refreshed.fromCache).toBe(false)
      expect(calls).toBe(2)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
