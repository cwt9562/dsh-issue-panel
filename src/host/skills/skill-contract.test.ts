import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { FLOW } from '../../protocol/workflow.ts'
import { FLOW_SKILL_DEFINITIONS } from './index.ts'

function skillContent(name: string): string {
  const skill = FLOW_SKILL_DEFINITIONS.find((candidate) => candidate.name === name)
  if (skill === undefined) throw new Error(`缺少技能：${name}`)
  return skill.content
}

// 技能正文是提示词而非可执行逻辑：断言领域术语和动作约束，用语义模式容忍改写，
// 不复制整句提示词或文档句子作为字面量。
function paragraphsOf(content: string): readonly string[] {
  return content.split(/\n\s*\n/)
}

describe('flow-* 技能契约', () => {
  describe('flow-to-issue', () => {
    it('按分诊映射自动推断类型，拿不准先问一次再建票', () => {
      const content = skillContent(FLOW.toIssue)

      expect(content).toContain('docs/agents/triage-labels.md')
      expect(content).toMatch(/Label in our tracker/)
      expect(content).toMatch(/bug[\s\S]*enhancement/)
      expect(content).toMatch(/自动推断|自动判断|自动分类/)
      expect(content).toMatch(/现状[\s\S]*需求/)
      expect(content).toMatch(/(拿不准|歧义|两类都成立|信息不足)[^。\n]*(问|确认)[^。\n]*一次/)
      expect(content).toMatch(
        /(答复|确认|选择)[^。\n]*(前|之前)[^。\n]*(不|勿|暂不)[^。\n]*(建票|创建)|(确认|答复|选择)[^。\n]*(后|才)[^。\n]*(建票|创建)/,
      )
      expect(content).toMatch(/GitHub/)
      expect(content).toMatch(/Gitea/)
      expect(content).toMatch(/本地/)
      expect(content).toContain('needs-triage')
    })

    it('强制恰好一个类型，映射角色缺失或标签不存在时在建票前停止', () => {
      const content = skillContent(FLOW.toIssue)

      expect(content).toMatch(/(恰好|只能|必须)[^。\n]*一个[^。\n]*类型/)
      expect(content).toMatch(/(不能|不得|禁止)[^。\n]*(两个|同时)[^。\n]*类型/)
      expect(content).toMatch(/(不能|不得|禁止)[^。\n]*(没有|无|缺少)[^。\n]*类型/)
      expect(content).toMatch(/不要[^。\n]*ready-for-[*＊]/)
      expect(content).toMatch(/(不|不要|禁止|不得)[^。\n]*指派/)
      expect(content).toMatch(/任一(角色|类型)|每个(角色|类型)|两个(角色|类型)/)
      expect(content).toMatch(/(映射|标签)[^。\n]*(缺失|缺少)/)
      expect(content).toMatch(/无法解析|解析失败|不可解析/)
      expect(content).toMatch(/不存在|找不到|未创建/)
      expect(content).toMatch(/(不要|不得|不能)[^。\n]*(猜|假定|回退)[^。\n]*(默认|标签)?/)
      expect(content).toMatch(/(不要|不得|不能)[^。\n]*自动创建/)
      expect(content).toMatch(/建票前[^。\n]*(停|不要建)|(停|不要建)[^。\n]*建票/)
      expect(content).not.toMatch(/不分类/)
      expect(content).not.toMatch(/不要添加[^。\n]*bug[^。\n]*enhancement/)
    })
  })

  describe('flow-triage-grill', () => {
    it('在证据明确时纠正标反的类型，并写明依据', () => {
      const content = skillContent(FLOW.triageGrill)

      expect(content).toContain('docs/agents/triage-labels.md')
      expect(content).toMatch(/类型[^。\n]*(标反|标错|错误|相反)/)
      expect(content).toMatch(/(替换|改为|换成)[^。\n]*(另一个|其他|另一)[^。\n]*(映射|类型)/)
      expect(content).toMatch(/(保持|恰好|只能)[^。\n]*一个[^。\n]*类型/)
      expect(content).toMatch(/(分析|依据)[\s\S]*(依据|理由|原因)/)
      expect(content).toMatch(/(不确定|两类都成立)[^。\n]*(不要改|不改|保持|维持)/)
    })
  })

  describe('flow-impl', () => {
    it('开工时自动认领无 assignee 的工单，不改状态标签，失败不阻塞', () => {
      const content = skillContent(FLOW.impl)
      const claim = paragraphsOf(content).find(
        (paragraph) =>
          paragraph.includes('--add-assignee @me') && paragraph.includes('GITEA_TOKEN'),
      )

      expect(claim).toBeDefined()
      expect(claim).toMatch(/前置检查[^。\n]*通过后[^。\n]*改代码前[^。\n]*认领/)
      expect(claim).toMatch(/已有\s*assignee[^。\n]*(跳过|不改|不覆盖)/)
      expect(claim).toContain('--add-assignee @me')
      expect(claim).toMatch(/Gitea[\s\S]*GITEA_TOKEN[\s\S]*tea/)
      expect(claim).toMatch(/\/api\/v1\/user/)
      expect(claim).toMatch(/\/api\/v1\/repos\/<owner>\/<repo>\/issues\/<index>\/assignees/)
      expect(claim).toMatch(/assignees/)
      expect(claim).toMatch(/不要打印|不得打印|不回显/)
      expect(claim).toMatch(/不要[^。\n]*(修改|改|增删)[^。\n]*(状态标签|标签)/)
      expect(claim).toMatch(/ready-for-agent[\s\S]*ready-for-human/)
      expect(claim).toMatch(/认领失败[^。\n]*说明原因[^。\n]*继续实现/)
      expect(claim).toMatch(/不要因此停下|不阻塞/)
      expect(claim).toMatch(/本地[^。\n]*跳过认领/)
      expect(claim).toMatch(/前置检查不通过[^。\n]*不要认领/)
    })
  })

  describe('流程文档与初始化约定', () => {
    it('流程文档包含登记推断、单类型强制、映射缺失停止与误分类纠正', () => {
      const content = readFileSync(
        new URL('../../../docs/agents/workflow.md', import.meta.url),
        'utf8',
      )
      const paragraphs = paragraphsOf(content)
      const registration = paragraphs.find(
        (paragraph) =>
          paragraph.includes('/flow-to-issue') &&
          /(infer|classif)/i.test(paragraph) &&
          paragraph.includes('needs-triage'),
      )
      const correction = paragraphs.find(
        (paragraph) => paragraph.includes('/flow-triage-grill') && /type label/i.test(paragraph),
      )

      expect(registration).toBeDefined()
      expect(registration).toMatch(/(exactly one|one type|single type)/i)
      expect(registration).toMatch(/asks? once/i)
      expect(registration).toMatch(/mapped|mapping/i)
      expect(registration).toMatch(/(lacks? .*role|both (type )?roles|任一角色)/i)
      expect(registration).toMatch(/(does not|never)[^.]*(assign|analyse|analyze)/i)
      expect(correction).toBeDefined()
      expect(correction).toMatch(/(wrong|misclassif)/i)
      expect(correction).toMatch(/(reason|records?)/i)
      expect(content).not.toMatch(/only registers the original facts/)
    })

    it('初始化生成的流程约定包含登记类型规则与分析纠正规则', () => {
      const content = skillContent(FLOW.setup)

      expect(content).toMatch(/flow-to-issue/)
      expect(content).toMatch(/(自动推断|推断|判断)[^。\n]*bug[^。\n]*enhancement/)
      expect(content).toMatch(/(拿不准|歧义|不明确)/)
      expect(content).toContain('needs-triage')
      expect(content).toMatch(/(恰好|只能)[^。\n]*一个[^。\n]*类型/)
      expect(content).toMatch(/(映射|标签)[^。\n]*(缺失|缺少|不存在)/)
      expect(content).toMatch(/(任一|每个|两个)(角色|类型)[^。\n]*(无|没有|缺|未)/)
      expect(content).toMatch(/flow-triage-grill/)
      expect(content).toMatch(/(标反|标错|错误)[^。\n]*(替换|改为|换成)/)
    })

    it('流程文档写明 flow-impl 开工自动认领与下一次刷新显示', () => {
      const content = readFileSync(
        new URL('../../../docs/agents/workflow.md', import.meta.url),
        'utf8',
      )
      const paragraph = paragraphsOf(content).find(
        (entry) => entry.includes('/flow-impl') && /claim/i.test(entry),
      )

      expect(paragraph).toBeDefined()
      expect(paragraph).toContain('--add-assignee @me')
      expect(paragraph).toMatch(/REST/)
      expect(paragraph).toMatch(/assignees/)
      expect(paragraph).toMatch(/failed claim/i)
      expect(paragraph).toMatch(/does not block/i)
      expect(paragraph).toMatch(/local Markdown/i)
      expect(paragraph).toMatch(/next refresh/i)
      expect(paragraph).toMatch(/60 seconds/)
    })

    it('初始化生成的流程约定包含 flow-impl 开工认领规则', () => {
      const content = skillContent(FLOW.setup)

      expect(content).toMatch(/开工认领|自动认领/)
      expect(content).toContain('--add-assignee @me')
      expect(content).toMatch(/REST[\s\S]*assignees|assignees[\s\S]*REST/)
      expect(content).toMatch(/不要打印|不打印|不回显/)
      expect(content).toMatch(/已有\s*assignee[^。\n]*(不改|跳过)/)
      expect(content).toMatch(/ready-for-agent|状态标签/)
      expect(content).toMatch(/本地[^。\n]*跳过/)
    })
  })
})
