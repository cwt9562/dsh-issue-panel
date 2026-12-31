import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { buildFlowImpl, flowImpl } from './flow-impl.ts'
import { flowSetup } from './flow-setup.ts'

describe('flow-impl 的自动 worktree 规则', () => {
  it('配置关闭时保持原提示词，不注入 worktree 规则', () => {
    const off = buildFlowImpl(false)

    expect(off.name).toBe(flowImpl.name)
    expect(off.content).toBe(flowImpl.content)
    expect(off.content).not.toMatch(/worktree/i)
  })

  it('配置开启时注入命名、类型与父子归属规则', () => {
    const content = buildFlowImpl(true).content

    expect(content).toMatch(/<type>\/<N>-<slug>/)
    expect(content).toMatch(/\.agents\/worktrees\/<type>\/<N>-<slug>/)
    expect(content).toMatch(/slug[^。\n]*(必填|不可省略)/)
    expect(content).toMatch(/bug[^。\n]*fix/)
    expect(content).toMatch(/enhancement[^。\n]*feat/)
    expect(content).toMatch(/chore/)
    expect(content).toMatch(/父票[\s\S]{0,160}(默认|继承|共用)/)
    expect(content).toMatch(/单独建 worktree/)
  })

  it('配置开启时注入复用、冲突与跨 worktree 边界', () => {
    const content = buildFlowImpl(true).content

    expect(content).toMatch(/已经在目标 worktree/)
    expect(content).toMatch(/已[^。\n]*登记[^。\n]*worktree/)
    expect(content).toMatch(/同名分支已存在/)
    expect(content).toMatch(/不删除、不覆盖/)
    expect(content).toMatch(/另一张票的 worktree[\s\S]{0,120}(主检出|新开会话)/)
  })

  it('配置开启时注入 fetch、基准与 DSH 两条创建路径', () => {
    const content = buildFlowImpl(true).content

    expect(content).toMatch(/git fetch origin main/)
    expect(content).toMatch(/origin\/<默认分支>/)
    expect(content).toMatch(/fetch 失败[\s\S]{0,80}(停下|停止)[\s\S]{0,80}(不创建|不要创建)/)
    expect(content).toMatch(/不要退回旧的本地 main/)
    expect(content).toContain(
      "enter_worktree({ name: '<type>/<N>-<slug>', from: 'origin/<默认分支>' })",
    )
    expect(content).toContain(
      'git worktree add .agents/worktrees/<type>/<N>-<slug> -b <type>/<N>-<slug> origin/<默认分支>',
    )
    expect(content).toMatch(/workdir|绝对路径/)
  })

  it('配置开启时要求保留同一会话的 push 与开 PR 关联', () => {
    const content = buildFlowImpl(true).content

    expect(content).toMatch(/git push[\s\S]{0,40}gh pr create/)
    expect(content).toMatch(/PR 关联/)
  })
  it('提示词覆盖三种后端的编号来源与基准约束', () => {
    const content = buildFlowImpl(true).content

    expect(content).toMatch(/GitHub\/Gitea 用票号/)
    expect(content).toMatch(/本地 Markdown 用票文件编号/)
    expect(content).toMatch(/origin\/<默认分支>/)
    expect(content).toMatch(/本地 `main` 引用保持不变/)
  })

  it('流程文档与初始化模板都写入 worktree 规则和配置说明', () => {
    const workflow = readFileSync(
      new URL('../../../docs/agents/workflow.md', import.meta.url),
      'utf8',
    )
    const agents = readFileSync(new URL('../../../AGENTS.md', import.meta.url), 'utf8')

    expect(workflow).toMatch(/autoWorktree/)
    expect(workflow).toMatch(/defaults to `false`/)
    expect(workflow).toMatch(/\.agents\/worktrees\/<type>\/<N>-<slug>/)
    expect(workflow).toMatch(/git fetch origin main/)
    expect(flowSetup.content).toMatch(/autoWorktree/)
    expect(flowSetup.content).toMatch(/\.agents\/worktrees\/<type>\/<N>-<slug>/)
    expect(agents).toMatch(/<fix\|feat\|chore>\/<ticket>-<slug>/)
    expect(agents).toMatch(/slug required/)
  })
})
