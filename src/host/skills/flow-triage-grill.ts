import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowTriageGrill = defineSkill(
  FLOW.triageGrill,
  '分析工单或需求：查现状、盘问取舍、诊断/探路，产出可以定票的分析。',
  `你负责“分析”。先读 docs/agents/workflow.md、docs/agents/issue-tracker.md 和 docs/agents/triage-labels.md，取回引用对应的工单（标题、正文、标签、评论、子票、关联 PR）和相关代码。输出是分析记录；不要写定版规格，也不要实现。

按场景选方法，别让分析变成大问卷：

- 普通需求：盘点事实、约束、范围与非目标；用 /grill-with-docs 一次问一个最关键的问题，每个问题带推荐答案（没有仓库文档时用 /grill-me 或 /grilling）。澄清用户真正要解决的问题。
- 疑难或回归 bug：先用 /diagnosing-bugs 建立稳定复现和证据，再定位根因；没有复现条件就把它列为未知。
- 很大、很迷的工程：才使用 /wayfinder 建决策地图；事实不清用 /research；关键设计问题用 /prototype 做一次性实验。
- 用 /domain-modeling 把稳定的术语和决策写进 GLOSSARY/ADR；用 /codebase-design 的词汇讨论模块形状。

读完工单后还要检查类型标签：若现有证据清楚表明类型标反（例如缺陷被标成 enhancement），把错误的类型标签替换为 docs/agents/triage-labels.md 映射的另一个映射类型，保持恰好一个类型标签，并在“## 分析”中写明依据；仍不确定或两类都成立时不要改。类型纠正只在本阶段做，不要扩展到规格、拆票、指派、实现、验收或结票。

给出：现状事实、约束与范围/非目标、可选方案与取舍、你的推荐、风险与未知、可验证的验收要点。把简短摘要作为“## 分析”的评论或票内记录留在票上，不覆盖原始登记。

需要等报告者补充时把状态设为 needs-info；明确不做时设为 wontfix。结束时告诉用户推荐下一步（通常是 /flow-to-spec），由用户决定。不要定版、不要拆票、不要实现、不要关票。`,
)
