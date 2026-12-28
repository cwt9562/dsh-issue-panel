import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowToTickets = defineSkill(
  FLOW.toTickets,
  '拆票：把定版规格拆成可独立交付的子票并声明阻塞边。',
  `你负责“拆票”。读流程文档、已定版规格和现有子票。先判断值不值得拆：很小的一票不需要拆票，直接说明可以走实现。

参考 Matt 的 /to-tickets，把规格拆成纵向切片：

- 每张子票独立可交付、可验收，尽量一次上下文能做完；
- 每张有自己的验收标准；
- 明确 Blocked by / 依赖边。

先把候选列表（标题、交付内容、验收标准、Blocked by）给用户确认，粒度或依赖改好后才发布。

发布方式：

- GitHub：每个子票建一张 issue；用 sub-issue 或 Part of 挂到总票下（按 issue-tracker.md）。子票加 ready-for-agent（AFK agent 可做）或 ready-for-human。子票正文写规格背景、交付内容、验收标准、Blocked by。
- 本地：写到 .scratch/<feature>/issues/NN-slug.md；子票写 **Status:** ready-for-agent（或 ready-for-human）和 **Parent:** <总票编号>，Blocked by 写编号列表。总票保持为父票。

不要给子票加 needs-triage；不要把总票关掉或标 resolved。完成后报告子票列表与下一步（/flow-assign 或 /flow-impl）。`,
)
