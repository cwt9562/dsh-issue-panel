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

  describe('flow-fix', () => {
    it('先核对 bug 类型，明确标反时与 triage-grill 同权纠正并停止', () => {
      const content = skillContent(FLOW.fix)

      expect(content).toContain('docs/agents/workflow.md')
      expect(content).toContain('docs/agents/issue-tracker.md')
      expect(content).toContain('docs/agents/triage-labels.md')
      expect(content).toMatch(/带 `bug` 类型标签/)
      expect(content).toMatch(/没有 `bug` 标签[^。\n]*停下/)
      expect(content).toMatch(/证据清楚表明类型标反[\s\S]*另一个类型/)
      expect(content).toMatch(/恰好保留一个类型标签/)
      expect(content).toMatch(/不同时保留两个/)
      expect(content).toMatch(/不确定[^。\n]*(不要改|不改)[^。\n]*询问/)
      expect(content).toMatch(/Blocked by[^。\n]*(停下|停)/)
    })

    it('复现诊断后在票上留下可恢复的修复方案与验收要点', () => {
      const content = skillContent(FLOW.fix)

      expect(content).toContain('/diagnosing-bugs')
      expect(content).toMatch(/复现[^。\n]*定位根因/)
      expect(content).toMatch(/不能复现[^。\n]*未知/)
      expect(content).toMatch(/needs-info/)
      expect(content).toContain('## 诊断与修复方案')
      expect(content).toMatch(/根因[\s\S]*修复方向[\s\S]*验收要点/)
      expect(content).toMatch(/验收要点[^。\n]*逐条可判定/)
      expect(content).toMatch(/复现验证与回归验证/)
      expect(content).toMatch(/GitHub\/Gitea 用一条新评论/)
      expect(content).toMatch(/本地 Markdown 追加到票文件/)
    })

    it('用户确认前不改标签、assignee 或代码；确认后才设一个 ready-for-*', () => {
      const content = skillContent(FLOW.fix)

      expect(content).toMatch(/用户确认前[^。\n]*不改任何标签[^。\n]*不改 assignee[^。\n]*不改代码/)
      expect(content).toMatch(/不改任何标签（诊断阶段按需设置 needs-info 除外）/)
      expect(content).toMatch(/每次只问[^。\n]*1 个问题/)
      expect(content).toMatch(/事实背景和推荐答案/)
      expect(content).toMatch(/把 needs-triage 或 needs-info 替换为恰好一个 ready-for-\*/)
      expect(content).toMatch(/ready-for-agent[\s\S]*ready-for-human/)
      expect(content).toMatch(/本地 Markdown 把 Status 设为对应值/)
      expect(content).toMatch(/不保留其它状态标签/)
    })

    it('确认后先认领再改代码，遵循 GitHub/Gitea 规则且失败不阻塞', () => {
      const content = skillContent(FLOW.fix)
      const claim = paragraphsOf(content).find(
        (paragraph) =>
          paragraph.includes('--add-assignee @me') && paragraph.includes('GITEA_TOKEN'),
      )

      expect(claim).toBeDefined()
      expect(content).toMatch(/## 确认之后[\s\S]*认领（改代码前）/)
      expect(claim).toMatch(/已有\s*assignee[^。\n]*(跳过|不改)/)
      expect(claim).toContain('--add-assignee @me')
      expect(claim).toMatch(/Gitea[\s\S]*GITEA_TOKEN[\s\S]*tea/)
      expect(claim).toMatch(/\/api\/v1\/user/)
      expect(claim).toMatch(/\/api\/v1\/repos\/<owner>\/<repo>\/issues\/<index>\/assignees/)
      expect(claim).toMatch(/不要打印|不回显/)
      expect(claim).toMatch(/不要修改任何状态标签/)
      expect(claim).toMatch(/ready-for-agent[\s\S]*ready-for-human/)
      expect(claim).toMatch(/认领失败[^。\n]*说明原因[^。\n]*继续修复/)
      expect(claim).toMatch(/不要因此停下|不阻塞/)
      expect(claim).toMatch(/本地[^。\n]*跳过/)
      expect(claim).toMatch(/前置检查或确认未通过时不得认领/)
    })

    it('先用失败复现测试修复并交付后停下，指向 flow-verify', () => {
      const content = skillContent(FLOW.fix)

      expect(content).toContain('/tdd')
      expect(content).toMatch(/先补一个当前会失败的复现\/回归测试/)
      expect(content).toMatch(/再做最小修复让它通过/)
      expect(content).toMatch(/Closes #N/)
      expect(content).toContain('## 交付')
      expect(content).toMatch(/不要自动验收、不要合并或关票/)
      expect(content).toMatch(/交付后停下[^。\n]*\/flow-verify/)
      expect(content).toMatch(/不负责登记、验收、合入和关票/)
    })

    it('可从中断处恢复，并在大改动或非 bug 时退回通用流程', () => {
      const content = skillContent(FLOW.fix)

      expect(content).toMatch(/## 中断后恢复/)
      expect(content).toMatch(/不重复诊断/)
      expect(content).toMatch(/不覆盖或重复追加已有的/)
      expect(content).toMatch(/有诊断但用户未确认[^。\n]*停在确认关卡/)
      expect(content).toMatch(/已确认（ready-for-\*）但未交付[^。\n]*从认领与修复继续/)
      expect(content).toMatch(/契约\/跨模块大改|本质是新需求/)
      expect(content).toMatch(/改走通用流程（如 \/flow-to-spec）/)
      expect(content).toMatch(/不要拦截/)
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
