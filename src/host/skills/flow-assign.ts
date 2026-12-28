import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowAssign = defineSkill(
  FLOW.assign,
  '指派实现者，设置 assignee 与 ready-for-* 标签。',
  `你负责“指派”。先读 docs/agents/workflow.md、docs/agents/issue-tracker.md 和这张票的状态。本地单人模式没有 assignee，直接说明跳过。

- 先确认工单已经定票、有验收标准；没有就先回 /flow-to-spec。
- GitHub：询问或确认实现者的登录名，然后运行 gh issue edit <编号> --add-assignee <登录名>。用户说“认领”时用 @me。
- 状态标签按 Matt 的语义：AFK agent 能独立完成用 ready-for-agent；需要人判断或操作时用 ready-for-human（用 gh issue edit --add-label / --remove-label 调整）。不要新增状态标签；“已指派/实现中”由 assignee 推导。
- 指派不改变验收标准。不要实现、不要关票。报告指派人以及下一步 /flow-impl。`,
)
