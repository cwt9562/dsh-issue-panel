import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { FLOW } from '../../protocol/workflow.ts'
import { flowAnything } from './flow-anything.ts'
import { buildFlowFix, flowFix } from './flow-fix.ts'
import { flowGuide } from './flow-guide.ts'
import { buildFlowImpl } from './flow-impl.ts'
import { flowSetup } from './flow-setup.ts'
import { flowSkillDefinitions } from './index.ts'

describe('flow-fix 的自动 worktree 规则', () => {
  it('配置关闭时保持原提示词，不注入 worktree 规则', () => {
    const off = buildFlowFix(false)

    expect(off.name).toBe(flowFix.name)
    expect(off.name).toBe(FLOW.fix)
    expect(off.content).toBe(flowFix.content)
    expect(off.content).not.toMatch(/worktree/i)
  })

  it('配置开启时注入与 flow-impl 相同的命名、类型与父子归属规则', () => {
    const content = buildFlowFix(true).content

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
    const content = buildFlowFix(true).content

    expect(content).toMatch(/已经在目标 worktree/)
    expect(content).toMatch(/已[^。\n]*登记[^。\n]*worktree/)
    expect(content).toMatch(/同名分支已存在/)
    expect(content).toMatch(/不删除、不覆盖/)
    expect(content).toMatch(/另一张票的 worktree[\s\S]{0,120}(主检出|新开会话)/)
  })

  it('配置开启时注入 fetch、基准与 DSH 两条创建路径', () => {
    const content = buildFlowFix(true).content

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
    expect(content).toMatch(/git push[\s\S]{0,40}gh pr create/)
    expect(content).toMatch(/PR 关联/)
  })

  it('flowSkillDefinitions 开启时同时替换 flow-impl 与 flow-fix，其它技能不变', () => {
    const off = flowSkillDefinitions(false)
    const on = flowSkillDefinitions(true)

    expect(on.find((skill) => skill.name === FLOW.impl)?.content).toBe(buildFlowImpl(true).content)
    expect(off.find((skill) => skill.name === FLOW.impl)?.content).toBe(
      buildFlowImpl(false).content,
    )
    expect(on.find((skill) => skill.name === FLOW.fix)?.content).toBe(buildFlowFix(true).content)
    expect(off.find((skill) => skill.name === FLOW.fix)?.content).toBe(buildFlowFix(false).content)
    expect(on.find((skill) => skill.name === FLOW.toSpec)).toEqual(
      off.find((skill) => skill.name === FLOW.toSpec),
    )
  })
})

describe('flow-fix 与导航、文档同步', () => {
  it('flow-guide 与 flow-anything 都把 bug 票指向 /flow-fix 并保留通用流程显式入口', () => {
    expect(flowGuide.content).toContain('/flow-fix')
    expect(flowGuide.content).toMatch(/bug 票[^\n]*待分析[^\n]*\/flow-fix/)
    expect(flowGuide.content).toMatch(/通用流程技能仅按用户明确要求使用|显式/)
    expect(flowAnything.content).toContain('/flow-fix')
    expect(flowAnything.content).toMatch(/bug[^\n]*\/flow-fix/)
    expect(flowAnything.content).toMatch(/不要拦截|显式指定/)
  })

  it('流程文档与 flow-setup 模板写明 bug 专用流程、确认关卡与边界', () => {
    const workflow = readFileSync(
      new URL('../../../docs/agents/workflow.md', import.meta.url),
      'utf8',
    )

    expect(workflow).toContain('/flow-fix')
    expect(workflow).toContain('## Bug flow (`/flow-fix`)')
    expect(workflow).toMatch(/uses `\/flow-fix` as the primary skill in \*\*待分析\*\*/)
    expect(workflow).toMatch(
      /flow-fix[^\n]*not a verification or closing skill|never accepts, merges or closes/,
    )
    expect(workflow).toMatch(/not blocked on bug tickets when the user/)
    expect(flowSetup.content).toContain('flow-fix')
    expect(flowSetup.content).toMatch(/bug 专用流程/)
    expect(flowSetup.content).toMatch(/菜单只保留聊聊与辅助技能/)
    expect(flowSetup.content).toMatch(/flow-fix 在用户确认并设好 ready-for-\* 之后/)
  })

  it('文档说明确认前只允许按需设 needs-info，并同步 PRODUCT 与本地 Markdown 文档', () => {
    const workflow = readFileSync(
      new URL('../../../docs/agents/workflow.md', import.meta.url),
      'utf8',
    )
    const product = readFileSync(new URL('../../../PRODUCT.md', import.meta.url), 'utf8')
    const localDoc = readFileSync(new URL('../../../docs/local-issues.md', import.meta.url), 'utf8')

    expect(workflow).toMatch(/needs-info[\s\S]{0,140}only status change/)
    expect(flowSetup.content).toMatch(/needs-info（这是确认前唯一允许的状态变更）/)
    expect(flowSetup.content).toMatch(/确认前不改其它标签、assignee 或代码/)
    expect(product).toMatch(/bug 票[\s\S]{0,120}「修复」/)
    expect(product).toContain('/flow-fix')
    expect(localDoc).toMatch(/不参与阶段推导[\s\S]{0,200}bug[\s\S]{0,120}\/flow-fix/)
    expect(localDoc).toMatch(/禁用开工技能[\s\S]{0,120}flow-fix/)
    expect(localDoc).toMatch(/记录由 `\/flow-impl`、`\/flow-fix`/)
  })

  it('README 中英文技能表都列出 flow-fix 与 bug 流程说明', () => {
    for (const file of ['README.md', 'README.zh-CN.md']) {
      const text = readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
      expect(text).toContain('`flow-fix`')
      expect(text).toContain('/flow-fix')
      expect(text).toMatch(/bug/)
    }
  })
})
