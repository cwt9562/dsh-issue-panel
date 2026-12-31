import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { FLOW } from '../../protocol/workflow.ts'
import { FLOW_SKILL_DEFINITIONS } from './index.ts'

function skillContent(name: string): string {
  const skill = FLOW_SKILL_DEFINITIONS.find((candidate) => candidate.name === name)
  if (skill === undefined) throw new Error(`缺少技能：${name}`)
  return skill.content
}

describe('flow-* 技能契约', () => {
  describe('flow-to-issue', () => {
    it('按分诊映射自动推断类型，拿不准时先问一次再建票', () => {
      const content = skillContent(FLOW.toIssue)

      expect(content).toContain('docs/agents/triage-labels.md')
      expect(content).toContain('Label in our tracker')
      expect(content).toContain('bug')
      expect(content).toContain('enhancement')
      expect(content).toContain('现状')
      expect(content).toContain('需求')
      expect(content).toContain('自动推断')
      expect(content).toMatch(/拿不准[\s\S]*问[\s\S]*一次/)
      expect(content).toContain('得到确定答复前不要建票')
      expect(content).toContain('Gitea')
      expect(content).toContain('本地')
    })

    it('成功建票强制恰好一个类型，并保留下一步之前的状态边界', () => {
      const content = skillContent(FLOW.toIssue)

      expect(content).toContain('恰好有一个类型标签')
      expect(content).toMatch(/不能两个类型都有[\s\S]*不能没有类型/)
      expect(content).toContain('needs-triage')
      expect(content).toContain('不要添加 ready-for-* 等状态标签')
      expect(content).toContain('映射缺失')
      expect(content).toContain('不要猜默认标签')
      expect(content).toContain('不要自动创建缺失标签')
      expect(content).not.toContain('不分类')
      expect(content).not.toContain('不要添加 ready-for-*、bug、enhancement')
    })
  })

  describe('flow-triage-grill', () => {
    it('在证据明确时纠正标反的类型，并写明依据', () => {
      const content = skillContent(FLOW.triageGrill)

      expect(content).toContain('docs/agents/triage-labels.md')
      expect(content).toContain('类型标反')
      expect(content).toContain('另一个映射类型')
      expect(content).toContain('恰好一个类型标签')
      expect(content).toContain('“## 分析”')
      expect(content).toContain('依据')
      expect(content).toMatch(/仍不确定[\s\S]*不要改/)
    })
  })

  describe('流程文档与初始化约定', () => {
    it('流程文档采用自动推断、强制分类与误分类纠正的登记规则', () => {
      const content = readFileSync(
        new URL('../../../docs/agents/workflow.md', import.meta.url),
        'utf8',
      )
      const normalized = content.replace(/\s+/g, ' ')

      expect(normalized).toContain('exactly one type label')
      expect(normalized).toContain('/flow-to-issue` registers the original facts and infers')
      expect(normalized).toContain('asks once')
      expect(normalized).toContain('mapped')
      expect(normalized).toContain('triage-labels.md')
      expect(content).not.toContain('only registers the original facts')
      expect(normalized).toContain('checks the type label')
      expect(normalized).toContain('wrong')
      expect(normalized).toContain('records the reason')
    })

    it('初始化生成的流程约定包含登记类型规则', () => {
      const content = skillContent(FLOW.setup)

      expect(content).toContain('登记约定')
      expect(content).toContain('flow-to-issue')
      expect(content).toContain('自动推断')
      expect(content).toContain('拿不准')
      expect(content).toContain('needs-triage')
      expect(content).toContain('恰好一个')
      expect(content).toContain('映射缺失')
    })
  })
})
