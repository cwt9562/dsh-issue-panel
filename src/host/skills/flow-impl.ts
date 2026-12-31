import { FLOW } from '../../protocol/workflow.ts'
import type { SkillRegistrationLike } from '../dsh-types.ts'
import { defineSkill } from './define.ts'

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

const WORKTREE_RULES = `## 自动 worktree（当前插件已开启 autoWorktree）

开始改代码前，先按以下规则确保这张票的工作树；不要跳过，也不要在主检出里直接改代码。

### 定名与归属

- 主票：当前票就是主票；如果当前票有父票，默认用父票作为主票（沿用父票的编号、slug、type 和那套分支/worktree）。只有用户在本次会话或提示里明确说“这张子票单独建 worktree”时，才改用当前子票作为主票。
- N：GitHub/Gitea 用票号；本地 Markdown 用票文件编号（NN）。父子关系按各后端已有信号读取。
- 分支名 = DSH 的 name = \`<type>/<N>-<slug>\`；目录固定为 \`.agents/worktrees/<type>/<N>-<slug>\`。
- slug 必填：由主票标题生成短英文 kebab-case（约 30 字符内，只含小写字母、数字、连字符），不要省略。
- type：主票有 bug 标签 → fix；否则有 enhancement → feat；否则 chore。
- 不要使用旧的 \`.worktrees\` 目录。

### 先检查再创建

1. 当前会话已经在目标 worktree 里 → 直接在里面工作，不 fetch、不新建。
2. 目标路径已是本仓库登记的 worktree 且分支正确 → 直接复用进入（DSH worktree 可用时用 \`enter_worktree({ name: '<type>/<N>-<slug>' })\`），不 fetch、不新建。
3. 同名分支已存在但还没有 worktree → \`git worktree add <目标路径> <分支名>\` 挂出来复用，不重开分支。
4. 目标路径存在但不是本仓库登记的 worktree、挂的是别的分支，或该分支已被其它 worktree 检出 → 停下并报告，不删除、不覆盖、不强制切换。
5. 当前会话在另一张票的 worktree 中而目标不同 → 停下并提示回主检出新开会话（DSH 只能进入当前检出池里的工作树）。

### 新建

- 只 fetch 仓库默认分支（本仓库 \`git fetch origin main\`；默认分支按远端 HEAD 识别，默认远端 origin），不要 fetch 全部分支。fetch 失败 → 停下报错，不创建 worktree，也不要退回旧的本地 main。
- 基于更新后的 \`origin/<默认分支>\` 创建；本地 \`main\` 引用保持不变。
- 如果当前会话有 \`enter_worktree\` 工具（DSH worktree 开着）：调用 \`enter_worktree({ name: '<type>/<N>-<slug>', from: 'origin/<默认分支>' })\`，由 DSH 创建并进入。
- 如果没有 \`enter_worktree\` 工具（DSH worktree 没开）：自己执行 \`git worktree add .agents/worktrees/<type>/<N>-<slug> -b <type>/<N>-<slug> origin/<默认分支>\`；会话 cwd 不会切换，之后所有命令都要在该 worktree 目录里执行（bash 的 workdir 参数，或文件用绝对路径）。
- 子票共用父票时，不重新 fetch，也不新建 worktree。
- 在 worktree 目录里执行 \`git push\` 和 \`gh pr create\`，保持 PR 关联（DSH 从同一会话的命令输出绑定 PR）。`

export function buildFlowImpl(autoWorktree: boolean): SkillRegistrationLike {
  const content = autoWorktree ? `${BASE_CONTENT.trimEnd()}\n\n${WORKTREE_RULES}` : BASE_CONTENT
  return defineSkill(FLOW.impl, DESCRIPTION, content)
}

export const flowImpl = buildFlowImpl(false)
