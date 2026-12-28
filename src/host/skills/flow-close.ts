import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowClose = defineSkill(
  FLOW.close,
  '结票：合入已验收版本、关票并留下结票说明。',
  `你负责“结票”。先确认验收已通过，并且验收的就是你将合入或关闭的同一个版本。读 docs/agents/workflow.md、工单、PR/review 或本地验收记录。

GitHub：

- 找到关联 PR。如果验收后又推了新 commit（当前 head 与批准 commit 不一致），不要合并；回到 /flow-verify。
- 尚未合入时，按仓库策略合入（默认 gh pr merge <PR> --merge；仓库要求 squash 或 rebase 就用那个，拿不准先问）。合并后确认 issue 是否已自动关闭：没关就先写结票说明再 gh issue close <编号>；已自动关闭也可以补一条结票说明，但不要重复关闭。
- 工单是总票时，等所有子票关闭后再结票。
- 不要改代码或验收标准。合并冲突或需要新改动时，退回 /flow-impl 或 /flow-verify。

本地：

- 已有“## 验收”通过且 Status 不是 resolved 时，把 Status 改成 resolved，这就是结票。如果验收是可选的且用户明确跳过了，也可以直接改成 resolved。
- 不要求分支或 commit；本地没有合并步骤。

结票说明：写清 PR/commit、验收记录、关键证据链接和后续票（如有）。可以用 gh issue comment 或写入票内。最后报告合入/关闭结果，不要留下过期的验收结论。`,
)
