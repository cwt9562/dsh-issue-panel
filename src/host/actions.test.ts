import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { CommandRunner } from '../core/command.ts'
import { runAction } from './actions.ts'

const tempDirs: string[] = []
const ITEM_KEY = 'local:.scratch/demo/issues/01-a.md'

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 20 })
  }
})

const RUN: CommandRunner = (command, args) => {
  if (command === 'git' && args.join(' ') === 'config user.name') {
    return Promise.resolve({ stdout: '测试员\n', stderr: '' })
  }
  return Promise.reject(new Error(`测试不应执行这个命令：${command} ${args.join(' ')}`))
}

async function workspace(
  markdown: string,
): Promise<{ readonly root: string; readonly ticket: string }> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-actions-'))
  tempDirs.push(root)
  const ticket = join(root, '.scratch', 'demo', 'issues', '01-a.md')
  await mkdir(dirname(ticket), { recursive: true })
  await writeFile(ticket, markdown, 'utf8')
  const tracker = join(root, 'docs', 'agents', 'issue-tracker.md')
  await mkdir(dirname(tracker), { recursive: true })
  await writeFile(tracker, '# Issue tracker: Local Markdown\n', 'utf8')
  return { root, ticket }
}

const WAITING = [
  '# 01 演示',
  '',
  'Status: ready-for-agent',
  '',
  '## 交付',
  '- 时间：2020-01-01T00:00:00Z',
  '- 改动：src/a.ts',
  '- 证据：evidence/a.txt',
  '',
].join('\n')

describe('runAction（本地）', () => {
  it('验收写入文件和 git 用户名，紧接着关票把 Status 改成 resolved', async () => {
    const { root, ticket } = await workspace(WAITING)
    const accepted = await runAction(RUN, {
      workspaceRoot: root,
      itemKey: ITEM_KEY,
      action: 'accept',
      body: '  复核通过  ',
    })
    const afterAccept = accepted.items[0]
    expect(afterAccept?.derived.stage).toBe('closing')
    expect(afterAccept?.records).toHaveLength(2)
    expect(afterAccept?.records.at(-1)).toMatchObject({
      kind: 'acceptance',
      verdict: 'accepted',
      by: '测试员',
      note: '复核通过',
    })

    const closed = await runAction(RUN, { workspaceRoot: root, itemKey: ITEM_KEY, action: 'close' })
    expect(closed.items[0]?.state).toBe('closed')
    expect(closed.items[0]?.derived.stage).toBe('closed')

    const body = await readFile(ticket, 'utf8')
    expect(body).toContain('Status: resolved')
    expect(body).toContain('## 验收')
    expect(body).toContain('- 结论：通过')
    expect(body).toContain('- 谁：测试员')
    expect(body).toContain('- 备注：复核通过')
  })

  it('打回必须有原因，不合法时文件保持不变', async () => {
    const { root, ticket } = await workspace(WAITING)
    const before = await readFile(ticket, 'utf8')

    await expect(
      runAction(RUN, { workspaceRoot: root, itemKey: ITEM_KEY, action: 'reject', body: '  ' }),
    ).rejects.toThrow('打回需要写明原因')
    expect(await readFile(ticket, 'utf8')).toBe(before)
  })

  it('拒绝本地不支持的认领与未到阶段的关票', async () => {
    const { root } = await workspace(WAITING)
    await expect(
      runAction(RUN, { workspaceRoot: root, itemKey: ITEM_KEY, action: 'claim' }),
    ).rejects.toThrow('本地单人模式不支持这个写操作')

    const closing = await workspace(
      `${WAITING}\n## 验收\n- 时间：2020-01-02T00:00:00Z\n- 结论：通过\n`,
    )
    // 先确认它确实处于待结票，然后再验证关票是允许的；另一种阶段由下一个断言覆盖。
    await expect(
      runAction(RUN, { workspaceRoot: root, itemKey: ITEM_KEY, action: 'close' }),
    ).rejects.toThrow('只有待结票的本地工单才能关票')
    const closed = await runAction(RUN, {
      workspaceRoot: closing.root,
      itemKey: ITEM_KEY,
      action: 'close',
    })
    expect(closed.items[0]?.derived.stage).toBe('closed')
  })
})
