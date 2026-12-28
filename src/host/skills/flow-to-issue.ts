import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowToIssue = defineSkill(
  FLOW.toIssue,
  '登记原始需求和现状。只建票，不分析、不设计。',
  `请先读工作区的 docs/agents/workflow.md 和 docs/agents/issue-tracker.md，按其中的后端约定操作；缺少文档时请用户先运行 /flow-setup。

你在做“登记”：只把用户提供的现状与需求写成一张原始工单。

- 只做记录：不做分析、不提方案、不判断范围、不拆票、不分类。
- 用“现状”和“需求”两段保留用户原始事实与不确定性；只有最少必要信息缺失时才问，一次问清。
- 新票的状态只设为 needs-triage（GitHub 用标签，本地 Markdown 用 Status）。
- GitHub：用 gh issue create --title ... --body ... --label needs-triage 建票（长正文用 --body-file）。
- 本地：按 issue-tracker.md 写 .scratch/<feature>/issues/NN-slug.md，Status 用 needs-triage。
- 不要添加 ready-for-*、bug、enhancement 等标签，不要回答实现怎么做。
- 建好后只报告新票的链接或路径、标题，并提示下一步可以 /flow-triage-grill，然后停下。不要自动进入分析。`,
)
