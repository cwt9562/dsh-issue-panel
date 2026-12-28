import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowVerify = defineSkill(
  FLOW.verify,
  '验收交付：对固定 revision 对照验收标准，批准或打回，并记录结论。',
  `你负责“验收”。先读 docs/agents/workflow.md、工单的定版规格与验收标准、交付（PR/review/证据，或本地 Handoff）。别人实现时验收必做；默认验收者是需求方，可以委托，但要写清谁验的。

1. 锁定被验收的 revision：GitHub 是关联 PR 当前 head 的 commit；本地是最新一条“## 交付”。之后的新 commit 或新交付都会让这次验收失效。
2. 逐条对照验收标准，看实际 diff 和证据；证据不足就自己跑关键路径或测试。做端到端检查（可以用 /tdd、项目已有 e2e 或手动实测），不要只信实现者的口头总结，也不要编造没看到的证据。
3. 代码评审可选：参考 /code-review 的 Standards + Spec 双轴。评审是验收的一部分，不单独开阶段。非阻塞问题建议另开票。
4. 记录结论并绑定 revision：
   - GitHub：在当前 head 上用 gh pr review <PR> --approve（可加简短正文）或 --request-changes --body “原因”。有阻塞问题就打回并逐条列出。若 GitHub 不允许你 review（如自己的 PR），请用户明确确认，并直接交由 /flow-close；不要伪造别人的批准。
   - 本地：在票文件追加“## 验收”记录（英文 ## Acceptance 也识别）：
     - 时间：ISO 8601
     - 结论：通过 或 打回
     - 谁：可选
     - 备注：可选；打回要写清原因
5. 打回后不要关票；等实现者改完、有新交付后再验收。通过后下一步是 /flow-close，由用户或合入人决定何时关。
6. 不要在验收里改业务代码、commit、merge 或关票。`,
)
