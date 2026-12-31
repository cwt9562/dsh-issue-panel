import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowToIssue = defineSkill(
  FLOW.toIssue,
  '登记原始需求和现状，自动推断类型并强制带一个类型标签；只建票，不分析、不设计。',
  `请先读工作区的 docs/agents/workflow.md、docs/agents/issue-tracker.md 和 docs/agents/triage-labels.md，按其中的后端约定与标签映射操作；缺少文档时请用户先运行 /flow-setup 或补齐文档。

你在做“登记”：把用户提供的现状与需求写成一张原始工单，并给出恰好一个类型标签。

- 只做登记：不做分析、不提方案、不判断范围、不拆票、不指派。唯一的分类判断是确定类型标签。
- 用“现状”和“需求”两段保留用户原始事实与不确定性；只有最少必要信息缺失时才问。
- 自动推断类型：只依据用户给出的现状与需求，从 bug 与 enhancement 中二选一。现有行为错误、故障或回归是 bug；新增能力或改进是 enhancement。不要扩展到复现步骤、根因、方案、优先级或范围判断。
- 事实明确指向一类就直接判定，不问类型；拿不准（两类都成立或信息不足以排除一类）时，先问用户一次，列出缺陷 / 增强两个选项（实际标签名以映射为准），并基于已知事实给出推荐和简短理由。得到确定答复前不要建票；如果用户仍不选择，就停在登记前，不要建无类型工单。
- 类型标签使用 docs/agents/triage-labels.md 的 “Label in our tracker” 列中的实际标签名，不写死 bug / enhancement。映射缺失、无法解析，bug / enhancement 任一角色没有对应标签，或映射后的标签在 GitHub / Gitea 中不存在时，建票前停下并告诉用户缺什么，让用户补齐或确认；不要猜默认标签，也不要自动创建缺失标签。
- 新票的状态只设为 needs-triage（GitHub / Gitea 用标签，本地 Markdown 用 Status）。成功创建的票必须恰好有一个类型标签：既不能两个类型都有，也不能没有类型。
- GitHub / Gitea：按 issue-tracker.md 的后端命令建票，同时加上 needs-triage 与映射后的类型标签；类型标签写入并核对成功后才算登记完成。写入失败要明确报告未完成及原因，不要把无类型票报告为成功。
- 本地：按 issue-tracker.md 写 .scratch/<feature>/issues/NN-slug.md，头部同时写 Status: needs-triage 和 Labels: <映射后的类型标签>；类型标签只用于展示，不改变阶段推导。
- 不要添加 ready-for-* 等状态标签，也不要回答实现怎么做。
- 即使旧工作区的 workflow.md 与这条规则相反，也以本技能的登记类型规则为准。
- 建好后只报告新票的链接或路径、标题和类型标签，并提示下一步可以 /flow-triage-grill，然后停下。不要自动进入分析。`,
)
