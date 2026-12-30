import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { CommandRunner } from '../core/command.ts'
import { detectBackend, loadSnapshot } from './snapshot.ts'

const tempDirs: string[] = []

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 20 })
  }
})

const GH_FAIL: CommandRunner = () => Promise.reject(new Error('gh unavailable'))
const GH_OK: CommandRunner = (command, args) => {
  if (command === 'gh' && args[0] === 'repo' && args[1] === 'view') {
    return Promise.resolve({
      stdout: JSON.stringify({ nameWithOwner: 'cwt9562/demo' }),
      stderr: '',
    })
  }
  return Promise.reject(new Error(`unexpected command: ${command} ${args.join(' ')}`))
}

async function workspace(trackerDocument: string | null): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-backend-'))
  tempDirs.push(root)
  if (trackerDocument !== null) {
    const file = join(root, 'docs', 'agents', 'issue-tracker.md')
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, trackerDocument, 'utf8')
  }
  return root
}

describe('detectBackend', () => {
  it.each([
    ['# Issue tracker: GitHub\n', 'github', 'GitHub'],
    ['# Issue tracker: GitHub Issues\n', 'github', 'GitHub'],
    ['# Issue tracker: Local Markdown\n', 'local', 'Local Markdown'],
    ['# Issue tracker：本地 Markdown\n', 'local', 'Local Markdown'],
    ['# Issue tracker：Gitea\n', 'gitea', 'Gitea'],
    ['# Issue tracker: Gitea Issues\n', 'gitea', 'Gitea'],
    ['# Issue tracker: GitLab\n', 'unsupported', 'GitLab'],
  ] as const)('识别 Matt 的 tracker 标题：%s', async (doc, kind, declared) => {
    const root = await workspace(doc)
    await expect(detectBackend(GH_FAIL, root)).resolves.toEqual({ kind, declared })
  })

  it('Gitea 内容没有标题时也不会误判成 GitHub 或本地', async () => {
    const root = await workspace('工单保存在 Gitea。\n')
    await expect(detectBackend(GH_OK, root)).resolves.toEqual({
      kind: 'gitea',
      declared: 'Gitea',
    })
  })

  it('没有 tracker 文档时，gh 可用选 GitHub，否则回退本地', async () => {
    const root = await workspace(null)
    await expect(detectBackend(GH_OK, root)).resolves.toEqual({
      kind: 'github',
      declared: 'GitHub',
    })
    await expect(detectBackend(GH_FAIL, root)).resolves.toEqual({
      kind: 'local',
      declared: 'Local Markdown',
    })
  })
})

describe('loadSnapshot', () => {
  it('声明了不支持的后端时明确失败，不假装成空的本地看板', async () => {
    const root = await workspace('# Issue tracker：GitLab\n\n现有 GitLab 约定。\n')
    await expect(loadSnapshot(GH_OK, root)).rejects.toThrow(
      /GitLab.*目前支持 GitHub、Gitea 与本地 Markdown/,
    )
  })

  it('没有文档且 gh 不可用时按本地读取（空仓库为空看板）', async () => {
    const root = await workspace(null)
    const snapshot = await loadSnapshot(GH_FAIL, root)
    expect(snapshot).toMatchObject({ backend: 'local', items: [], warnings: [] })
  })
})
