import { FLOW } from '../../protocol/workflow.ts'
import type { SkillRegistrationLike } from '../dsh-types.ts'
import { defineSkill } from './define.ts'
import { WORKTREE_RULES } from './worktree-rules.ts'

const DESCRIPTION = '实现一张已定票：TDD、端到端实测证据、提交并交付（PR 或本地 Handoff）。'

const BASE_CONTENT = `你负责“实现”一张已经定版的工单。先读 docs/agents/workflow.md、docs/agents/issue-tracker.md、工单与验收标准。引用可能是 #42 或本地文件路径。

开工前：

- 没有定版规格/验收标准 → 停下，建议 /flow-to-spec。
- 还有未关闭的 Blocked by → 报告并停。
- 规格有疑问或范围要变 → 回 /flow-to-spec，或让用户定；不要悄悄扩张范围。

开工认领：

- 前置检查通过后、改代码前，先检查工单是否已有 assignee；已有 assignee 就静默跳过（不改派）；没有 assignee 时认领当前用户。
- GitHub：没有 assignee 时执行 gh issue edit <编号> --add-assignee @me。
- Gitea：没有 assignee 时，解析 origin 的 Gitea 主机与 owner/repo；凭据先读 GITEA_TOKEN，没有就读 tea 登录配置，不要打印或回显令牌；用认证的 GET <webBase>/api/v1/user 取得当前登录名，再 POST <webBase>/api/v1/repos/<owner>/<repo>/issues/<index>/assignees，请求体 {"assignees":["<登录名>"]}。
- 认领只改 assignee；不要修改任何状态标签（ready-for-agent / ready-for-human 保持原样），不要新增标签或 workflow 状态。
- 认领失败（权限不足、登录过期、网络错误、解析不到凭据或登录名等）时说明原因并继续实现，不要因此停下，也不要假装成功。
- 本地 Markdown 没有 assignee，跳过认领。
- 前置检查不通过而停下时不要认领。

实现：

- 遵循 Matt 的 implement：用 /tdd 在事先确认的接缝先红后绿；必要时用 /diagnosing-bugs；遵守仓库的类型检查、测试与 lint，经常跑单测，最后跑完整检查。
- 不要把代码评审当作实现里的自动收尾；评审属于 /flow-verify 里的可选检查。
- 从真实用户入口做端到端实测。证据可以是截图或录屏、CLI 输出、日志、数据前后对比；存成仓库里的文件（建议 .scratch/<feature>/evidence/，或仓库已有目录），交付时列出路径。不能验证的项明确写“未验证”，不要编造。

提交与交付：

- 在实现阶段 commit 到当前分支，用小而有意义的提交。
- GitHub：推分支、开 PR；可先 draft，交付时转为 ready for review。PR 正文包含概述、验收标准勾选、证据链接，并写 Closes #N。验收看 PR 当前 head commit。
- 本地：不需要 PR。在票文件末尾追加中文“## 交付”记录（英文 ## Handoff 也识别，但主要写中文）：
  - 时间：ISO 8601（含时区）
  - 改动：相对仓库的改动文件路径，逗号分隔
  - 证据：仓库内证据文件路径，逗号分隔
  - 谁：可选
  不要求写 commit SHA；本地不要求一定有分支或 commit。

不要自动验收、不要合并或关票。交付后停下，报告 revision（PR head 或本地改动文件）、证据、未验证项；下一步是 /flow-verify（别人实现时验收必做）。`

export function buildFlowImpl(autoWorktree: boolean): SkillRegistrationLike {
  const content = autoWorktree ? `${BASE_CONTENT.trimEnd()}\n\n${WORKTREE_RULES}` : BASE_CONTENT
  return defineSkill(FLOW.impl, DESCRIPTION, content)
}

export const flowImpl = buildFlowImpl(false)
