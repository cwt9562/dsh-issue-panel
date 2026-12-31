import { FLOW } from '../../protocol/workflow.ts'
import type { SkillRegistrationLike } from '../dsh-types.ts'
import { defineSkill } from './define.ts'
import { WORKTREE_RULES } from './worktree-rules.ts'

const DESCRIPTION =
  '修复 bug 工单：诊断、确认根因与验收要点、修复并交付（PR ready 或本地 Handoff）；不含验收与结票。'

const BASE_CONTENT = [
  '你负责“修复”一张带 `bug` 类型标签的工单。先读 docs/agents/workflow.md、docs/agents/issue-tracker.md、docs/agents/triage-labels.md、工单全文（含评论、标签、关系、关联 PR）和相关代码。',
  '',
  '范围：本技能覆盖 bug 工单从待分析/待补充到修复交付的整个流程；不负责登记、验收、合入和关票（交付后交给 /flow-verify 与 /flow-close）。',
  '',
  '## 开工前检查',
  '',
  '- 工单必须带 `bug` 类型标签（本地 Markdown 看 Labels）。没有 `bug` 标签就停下，不进入诊断、不改任何东西，说明并建议 /flow-triage-grill、纠正类型或走通用流程。',
  '- 如果证据清楚表明类型标反（例如实际是 enhancement）：按 /flow-triage-grill 的同一规则，把错误类型替换为 docs/agents/triage-labels.md 映射的另一个类型——恰好保留一个类型标签，不同时保留两个——并在票上写明依据，然后停止 bug 流程、建议显式走通用流程。仍不确定或两类都成立时不要改类型标签，停下询问用户。',
  '- 还有未关闭的 Blocked by → 报告并停，不改标签、不改代码（与 /flow-impl 相同）。',
  '- 如果工单已进入待验收、待结票或已关闭，或已有就绪 PR / 本地交付记录 / 验收记录：不要重做，报告当前状态并指向 /flow-verify 或 /flow-close。',
  '',
  '## 复现与诊断',
  '',
  '- 用 /diagnosing-bugs 建立稳定复现并定位根因。不能复现或条件不足时，把已知事实与未知列清楚，不要编造。',
  '- 需要报告者补充信息时，把状态设为 needs-info（替换 needs-triage），停下等回复。',
  '- 把诊断记录在票上、不覆盖原始登记：GitHub/Gitea 用一条新评论，本地 Markdown 追加到票文件；小节标题用 `## 诊断与修复方案`，至少写清：',
  '  - 根因',
  '  - 修复方向',
  '  - 验收要点：逐条可判定，包含复现验证与回归验证',
  '  - 未解未知（如有）',
  '',
  '## 确认关卡（修复前必须停下）',
  '',
  '- 请用户确认根因、修复方向与验收要点。每次只问当前最关键的 1 个问题，并给出回答它所需的事实背景和推荐答案；通过提问工具提问时遵守无限等待规则。',
  '- 用户确认前：不改任何标签（诊断阶段按需设置 needs-info 除外）、不改 assignee、不改代码。用户指出偏差就回到诊断并更新票上记录，不要推进。',
  '',
  '## 确认之后',
  '',
  '1. 状态：把 needs-triage 或 needs-info 替换为恰好一个 ready-for-* —— AFK agent 能独立完成用 ready-for-agent，需要人判断或操作时用 ready-for-human；本地 Markdown 把 Status 设为对应值。不保留其它状态标签，不改类型与其他标签。',
  '2. 确认后就继续在同一会话修复；不要再让用户重新触发技能。',
  '3. 认领（改代码前）：GitHub/Gitea 且工单还没有 assignee 时认领当前用户；已有 assignee 就静默跳过，不改派。GitHub 用 `gh issue edit <编号> --add-assignee @me`；Gitea 解析 origin 的 Gitea 主机与 owner/repo，凭据先读 GITEA_TOKEN，没有就读 tea 登录配置，不要打印或回显令牌；用认证的 GET `<webBase>/api/v1/user` 取得当前登录名，再 POST `<webBase>/api/v1/repos/<owner>/<repo>/issues/<index>/assignees`，请求体 `{"assignees":["<登录名>"]}`。认领只改 assignee，不要修改任何状态标签（ready-for-agent / ready-for-human 保持原样）；认领失败（权限不足、登录过期、网络错误、解析不到凭据或登录名等）说明原因并继续修复，不要因此停下，也不要假装成功；本地 Markdown 没有 assignee，跳过。前置检查或确认未通过时不得认领。',
  '',
  '## 修复',
  '',
  '- 用 /tdd：先补一个当前会失败的复现/回归测试（没有测试框架时用等价的可执行复现），确认它失败，再做最小修复让它通过；遵守仓库的类型检查、测试与 lint，经常跑单测，最后跑完整检查。',
  '- 从真实用户入口做端到端实测。证据可以是截图或录屏、CLI 输出、日志、数据前后对比；存成仓库里的文件（建议 .scratch/<feature>/evidence/，或仓库已有目录），交付时列出路径。不能验证的项明确写“未验证”，不要编造。',
  '- 如果修复涉及契约/跨模块大改，或诊断发现本质是新需求：停下，报告并建议显式改走通用流程（如 /flow-to-spec）或先纠正类型；不要擅自改道或悄悄扩大范围。',
  '',
  '## 交付并停',
  '',
  '- 在实现阶段 commit 到当前分支，用小而有意义的提交。',
  '- GitHub/Gitea：推分支、开 PR；可先 draft，交付时转为 ready for review。PR 正文包含根因概述、修复、验收要点勾选、证据链接，并写 `Closes #N`。交付点是对应当前 head 的 ready PR。',
  '- 本地 Markdown：不需要 PR。在票文件末尾追加中文 `## 交付` 记录（英文 `## Handoff` 也识别，但主要写中文）：',
  '  - 时间：ISO 8601（含时区）',
  '  - 改动：相对仓库的改动文件路径，逗号分隔',
  '  - 证据：仓库内证据文件路径，逗号分隔',
  '  - 谁：可选',
  '  不要求写 commit SHA；本地不要求一定有分支或 commit。',
  '- 不要自动验收、不要合并或关票。交付后停下，报告 revision（PR head 或本地改动文件）、证据、未验证项；下一步是 /flow-verify（别人实现时验收必做）。',
  '',
  '## 中断后恢复',
  '',
  '- 再次对同一张票调用本技能时，先读票上的 `## 诊断与修复方案`、标签/Status 与 PR/交付记录，按当前进度继续：',
  '  - 有诊断但用户未确认 → 停在确认关卡，不重新诊断；',
  '  - 已确认（ready-for-*）但未交付 → 从认领与修复继续；',
  '  - 已交付或待验收/待结票 → 只报告并指向 /flow-verify 或 /flow-close。',
  '- 不重复诊断、不覆盖或重复追加已有的 `## 诊断与修复方案`；需要更新就在原记录上修订并说明依据。',
  '',
  '## 与通用技能的关系',
  '',
  '- 本技能是 bug 工单的默认流程；/flow-to-spec、/flow-to-tickets、/flow-assign、/flow-impl 等通用流程技能仍可由用户显式调用，不要拦截。',
  '- 只有用户显式改走通用流程，或本技能判定应退回通用流程时，才使用通用技能。',
].join('\n')

export function buildFlowFix(autoWorktree: boolean): SkillRegistrationLike {
  const content = autoWorktree ? `${BASE_CONTENT.trimEnd()}\n\n${WORKTREE_RULES}` : BASE_CONTENT
  return defineSkill(FLOW.fix, DESCRIPTION, content)
}

export const flowFix = buildFlowFix(false)
