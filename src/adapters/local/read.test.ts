import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { readLocalItems } from './read.ts'

const tempDirs: string[] = []

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 20 })
  }
})

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-local-'))
  tempDirs.push(root)
  await mkdir(join(root, '.scratch', 'demo', 'issues'), { recursive: true })
  return root
}

describe('readLocalItems', () => {
  it('读取可选的标签与里程碑，去重并支持别名', async () => {
    const root = await workspace()
    await writeFile(
      join(root, '.scratch', 'demo', 'issues', '01-tagged.md'),
      '# 01 带标签的票\n\nStatus: ready-for-agent\nLabels: bug, enhancement, `bug`\nMilestone: v2.0\n',
      'utf8',
    )
    await writeFile(
      join(root, '.scratch', 'demo', 'issues', '02-tags.md'),
      '# 02 标签别名\n\nStatus: needs-info\nTags: `ui`, backend\n里程碑：2026 平台版\n',
      'utf8',
    )
    await writeFile(
      join(root, '.scratch', 'demo', 'issues', '03-plain.md'),
      '# 03 没有标签\n\nStatus: needs-triage\nLabels: none\nMilestone: -\n',
      'utf8',
    )

    const result = await readLocalItems(root)
    expect(result.items).toHaveLength(3)
    expect(result.items[0]).toMatchObject({
      ref: '#01',
      title: '带标签的票',
      labels: ['bug', 'enhancement'],
      milestone: 'v2.0',
      localStatus: 'ready-for-agent',
    })
    expect(result.items[1]).toMatchObject({
      ref: '#02',
      labels: ['ui', 'backend'],
      milestone: '2026 平台版',
      localStatus: 'needs-info',
    })
    expect(result.items[2]).toMatchObject({
      ref: '#03',
      labels: [],
      milestone: null,
      localStatus: 'needs-triage',
    })
  })

  it('标题开头重复文件编号时去掉，编号不匹配时不误删', async () => {
    const root = await workspace()
    await writeFile(
      join(root, '.scratch', 'demo', 'issues', '04-prefixed.md'),
      '# 04: 带编号前缀的标题\n\nStatus: ready-for-agent\n',
      'utf8',
    )
    await writeFile(
      join(root, '.scratch', 'demo', 'issues', '05-year.md'),
      '# 2026 年计划\n\nStatus: ready-for-agent\n',
      'utf8',
    )

    const result = await readLocalItems(root)
    expect(result.items.map((item) => item.title)).toEqual(['带编号前缀的标题', '2026 年计划'])
  })
})
