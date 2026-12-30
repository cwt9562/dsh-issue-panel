/** RPC 层：快照缓存命中、force 参数与写操作接入。 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { CommandRunner } from '../core/command.ts'
import type { DshContext } from './dsh-types.ts'
import { createRpcHandler } from './rpc.ts'
import { createSnapshotCache } from './snapshot-cache.ts'
import { loadSnapshot } from './snapshot.ts'

const tempDirs: string[] = []

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 20 })
  }
})

const GRAPHQL = JSON.stringify({
  data: {
    viewer: { login: 'alice' },
    repository: {
      nameWithOwner: 'owner/repo',
      issues: {
        totalCount: 1,
        nodes: [
          {
            number: 1,
            title: '缓存测试',
            body: '正文',
            url: 'https://example.test/issues/1',
            state: 'OPEN',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
            closedAt: null,
            labels: { nodes: [{ name: 'enhancement' }] },
            milestone: null,
            author: { login: 'alice' },
            assignees: { nodes: [] },
            parent: null,
            issueDependenciesSummary: { blockedBy: 0 },
          },
        ],
      },
      pullRequests: { totalCount: 0, nodes: [] },
    },
  },
})

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-rpc-'))
  tempDirs.push(root)
  const tracker = join(root, 'docs', 'agents', 'issue-tracker.md')
  await mkdir(dirname(tracker), { recursive: true })
  await writeFile(tracker, '# Issue tracker: GitHub\n', 'utf8')
  return root
}

function fakeRunner(): { run: CommandRunner; calls: () => number } {
  let calls = 0
  const run: CommandRunner = (command, args) => {
    calls += 1
    if (command !== 'gh') return Promise.reject(new Error(`unexpected ${command}`))
    if (args[0] === 'repo' && args[1] === 'view') {
      return Promise.resolve({
        stdout: JSON.stringify({ nameWithOwner: 'owner/repo' }),
        stderr: '',
      })
    }
    if (args[0] === 'api' && args[1] === 'graphql') {
      return Promise.resolve({ stdout: GRAPHQL, stderr: '' })
    }
    return Promise.reject(new Error(`unexpected gh ${args.join(' ')}`))
  }
  return { run, calls: () => calls }
}

const scope: DshContext = {
  logger: () => ({ info: () => undefined, warn: () => undefined, error: () => undefined }),
  get: () => undefined,
  inject: () => undefined,
  effect: () => undefined,
}

describe('createRpcHandler', () => {
  it('TTL 内重复 snapshot.get 命中缓存，force 强制重新读取', async () => {
    const root = await workspace()
    const runner = fakeRunner()
    const snapshots = createSnapshotCache({
      loadLive: (workspaceRoot) => loadSnapshot(runner.run, workspaceRoot),
    })
    const handler = createRpcHandler(scope, runner.run, snapshots)

    const first = await handler.handle('snapshot.get', { workspaceRoot: root })
    expect(first).toMatchObject({ ok: true, data: { fromCache: false, workspaceRoot: root } })
    expect(runner.calls()).toBe(2)

    const cached = await handler.handle('snapshot.get', { workspaceRoot: root })
    expect(cached).toMatchObject({ ok: true, data: { fromCache: true } })
    expect(runner.calls()).toBe(2)

    const forced = await handler.handle('snapshot.get', { workspaceRoot: root, force: true })
    expect(forced).toMatchObject({ ok: true, data: { fromCache: false } })
    expect(runner.calls()).toBe(4)
  })

  it('拒绝非布尔值的 force', async () => {
    const root = await workspace()
    const runner = fakeRunner()
    const snapshots = createSnapshotCache({
      loadLive: (workspaceRoot) => loadSnapshot(runner.run, workspaceRoot),
    })
    const handler = createRpcHandler(scope, runner.run, snapshots)
    const result = await handler.handle('snapshot.get', { workspaceRoot: root, force: 'yes' })
    expect(result).toMatchObject({ ok: false, error: { message: 'force 必须是布尔值' } })
  })

  it('action.run 通过共享缓存服务执行写操作并返回最新快照', async () => {
    const root = await workspace()
    const runner = fakeRunner()
    const snapshots = createSnapshotCache({
      loadLive: (workspaceRoot) => loadSnapshot(runner.run, workspaceRoot),
    })
    const handler = createRpcHandler(scope, runner.run, snapshots)
    const before = await handler.handle('snapshot.get', { workspaceRoot: root })
    expect(before).toMatchObject({ ok: true, data: { fromCache: false } })
    // 认领需要 ready 阶段；这条 GitHub 工单没有 ready-for-agent 标签，所以应被最新校验拒绝。
    const rejected = await handler.handle('action.run', {
      workspaceRoot: root,
      itemKey: 'github:1',
      action: 'claim',
    })
    expect(rejected).toMatchObject({ ok: false, error: { code: 'action-failed' } })
    expect(runner.calls()).toBe(4)
    const after = await handler.handle('snapshot.get', { workspaceRoot: root })
    expect(after).toMatchObject({ ok: true, data: { fromCache: true } })
    expect(runner.calls()).toBe(4)
  })
})
