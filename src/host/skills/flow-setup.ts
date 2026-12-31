import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowSetup = defineSkill(
  FLOW.setup,
  '在现有 Matt setup 之上增量初始化 DIP：保留 tracker、标签映射与领域文档，只补 workflow 约定。',
  `你负责 /flow-setup：在仓库现有配置之上增量加入 DIP 约定。它借鉴 Matt 的 /setup-matt-pocock-skills 的“探索 → 逐项确认 → 展示草稿 → 写入”，但必须兼容 Matt 已经写出的 setup；不要用我们的模板覆盖它，也不要调用 Matt 的 setup 代替。

## 兼容原则（优先于下面的模板）

- 先读现有的 docs/agents/issue-tracker.md、triage-labels.md、domain.md、workflow.md（如有），以及 CLAUDE.md / AGENTS.md 里的 “## Agent skills” 块。已有内容是仓库决定，是权威；不要重写、重排、删除，或把自定义内容换成默认模板。只补 DIP 缺少的最小段落。
- Matt 的 “PRs as a request surface” 等选项、已有命令和例子保持原样。
- 已有 triage-labels.md 的 “Label in our tracker” 列是实际标签名。不要把它改回默认名；不要根据默认名创建重复标签。如果已有自定义映射而 DIP 目前还不能识别这些标签名，报告这个限制，不要重命名标签。
- 已有 issue-tracker.md 的后端声明是权威。GitHub、Gitea 或本地 Markdown 可以直接叠加 DIP。GitLab 或其他 tracker 尚未适配：遇到它们时保留所有现有文档与 Agent skills 块，不写 workflow.md，清楚报告 “DIP 目前支持 GitHub、Gitea 与本地 Markdown；当前后端是 <名称>，尚未支持”，然后停下。只有用户明确选择切换后端后，才展示并确认重写。
- 仓库已有 Matt setup 但缺 workflow.md，是正常的增量场景：只补缺的，不重建已有文件。
- 写文件或块之前展示将新增/修改的确切内容，并得到确认。不要删除文件，不要改已有 skill。

## 先探索

- git remote -v、gh repo view --json nameWithOwner、gh 是否登录；也识别 Gitea/GitLab remote，不要假设 GitHub。Gitea 只检查 tea login list 或 GITEA_TOKEN 是否配置，绝不打印或写入令牌。
- 现有 CLAUDE.md、AGENTS.md 及其中已有的 “## Agent skills” 块。
- GLOSSARY.md、GLOSSARY-MAP.md、CONTEXT.md、docs/adr/、docs/agents/、.scratch/。
- 已有 docs/agents 文档的原文与 triage 标签（gh label list；Gitea 用 tea labels list；都只读）。
- triage 等相关技能是否存在（只报告，不安装）。

只报告缺失的环境，不自动安装插件或技能、不登录 gh / tea、不创建某一张票。

## 汇报并确认

先说明检测到的 tracker 与 Matt setup 完整度。可兼容时，跳过探索已经确定的项，每项先给推荐答案：

1. 工单后端：已有 GitHub、Gitea 或 Local Markdown 声明就沿用，不重新选；否则按 remote 推荐——GitHub 远端且 gh 可达推荐 GitHub，Gitea 远端且 tea / GITEA_TOKEN 可达推荐 Gitea，都没有就推荐本地 Markdown。推荐不是擅自切换。
2. 标签：沿用现有映射（默认 Matt 的五个状态标签与 bug / enhancement）。只在没有映射时给默认值；不要创建重复标签。
3. Domain docs：沿用已有单上下文或多上下文；缺失时默认单上下文（根 GLOSSARY.md + docs/adr/），发现多个 bounded context 才问多上下文。

## 兼容的写入清单（仅后端受支持时）

### docs/agents/workflow.md

缺失时新建；已有则保留原内容，只补缺失的 DIP 约定。应覆盖：

- 阶段：登记 → [分析] → 定票 → [拆票] → [指派] → 实现 → [验收] → 结票；方括号可选。
- 技能入口：flow-to-issue、flow-triage-grill、flow-fix、flow-to-spec、flow-to-tickets、flow-assign、flow-impl、flow-verify、flow-close、flow-setup、flow-guide、flow-anything。
- 登记约定：flow-to-issue 根据现状与需求自动推断 bug / enhancement；拿不准先问一次；建票成功时强制带恰好一个映射后的类型标签，状态仍为 needs-triage；映射缺失、任一角色无对应标签或映射标签不存在时停下，不猜默认值。
- 分析约定：flow-triage-grill 在证据明确表明类型标反时，将其替换为另一个映射类型，并在分析记录写明依据。
- bug 专用流程：带 bug 类型标签的工单默认走 /flow-fix，一个技能覆盖待分析/待补充到修复交付：核对类型（非 bug 停下；证据明确标反时按分析规则替换为另一个映射类型并写明依据，不确定则停下询问）；用 /diagnosing-bugs 复现与诊断，需要报告者补充时设 needs-info（这是确认前唯一允许的状态变更）；在票上留下「## 诊断与修复方案」（根因、修复方向、逐条可判定的验收要点含复现与回归验证、未解未知；GitHub/Gitea 用评论，本地写票文件）；请用户确认（修复前硬关卡，确认前不改其它标签、assignee 或代码）；确认后把 needs-triage/needs-info 替换为恰好一个 ready-for-*（ready-for-agent 或 ready-for-human）并在同一会话继续；按 /tdd 先补失败复现测试再修；交付 PR ready 或本地「## 交付」后停下并提示 /flow-verify；/flow-fix 不负责验收、合入、关票；大改动或本质是新需求时停下并建议显式改走通用流程或纠正类型。面板对 bug 票在待分析/待补充/待实现/实现中主推 /flow-fix，菜单只保留聊聊与辅助技能；通用流程技能仍可显式调用，不硬拦截。/flow-guide 与 /flow-anything 对 bug 票同样指向 /flow-fix。
- 不新增状态标签，沿用已有分诊标签。GitHub 与 Gitea 阶段由 assignee、PR、review 推导；本地由 Status 与交付/验收记录推导。
- 开工认领：flow-impl 在前置检查通过后、改代码前，对没有 assignee 的 GitHub/Gitea 工单把当前用户设为 assignee。GitHub 用 gh issue edit <编号> --add-assignee @me；Gitea 用 REST 的 assignees 接口，凭据先读 GITEA_TOKEN 其次 tea 登录配置，并明确当前登录名，不要打印令牌。已有 assignee 不改；不改任何状态标签（ready-for-agent / ready-for-human 保留）；认领失败说明原因并继续实现，不阻塞；本地 Markdown 跳过；面板下一次刷新后按 assignee 显示“实现中”。
- flow-fix 在用户确认并设好 ready-for-* 之后、改代码之前，对没有 assignee 的 GitHub/Gitea 工单按同一套规则认领当前用户；前置检查或确认未通过时不认领。
- commit 属于实现阶段；PR 是实现出口；验收绑在当前 PR head；结票负责 merge 与 close。别人实现时验收必做；代码评审是验收的可选部分，不单独开阶段。
- worktree（插件配置 autoWorktree 默认关闭，开启后在 /flow-impl 或 /flow-fix 开始改代码前触发）：主票用票号 N 与标题生成的必填 slug，分支与 DSH name 为 <type>/<N>-<slug>，目录为 .agents/worktrees/<type>/<N>-<slug>；type 按 bug→fix、否则 enhancement→feat、否则 chore；子票默认继承父票，显式说“单独建 worktree”才用子票编号。先只 fetch 默认分支（本仓库 origin main），基于更新后的 origin/<默认分支> 创建，不改本地 main，fetch 失败停下不创建也不回退。DSH 有 enter_worktree 工具就用它创建并进入，没有就自己 git worktree add 且会话 cwd 不切换、后续命令在 worktree 目录执行。复用已存在且分支正确的 worktree 或同名分支（挂出复用），不重复 fetch/创建；路径被占、分支不对或已被其它 worktree 检出则停下报错，不删除、不覆盖、不强制切换；当前会话在另一张票的 worktree 中而目标不同则停下，提示回主检出新开会话。子票共用父票时不重新 fetch 或新建；在同一会话里 git push / gh pr create 保留 PR 自动关联。
- 本地记录（主要中文，也识别英文标题与字段）：“## 交付”（Handoff）字段为 时间/改动/证据，可选 谁/备注；“## 验收”（Acceptance）字段为 时间/结论（通过或打回），可选 谁/备注。时间用 ISO 8601；改动和证据是仓库内路径，证据可放 .scratch/<feature>/evidence/。按时间排序；新的交付会让之前的验收作废；本地不要求 SHA。
- 本地单人没有 assignee，不记录“实现中”，也不要求分支或 commit。
- 向用户提问时必须无限等待：提问工具的 schema 没有 timeout 参数（默认阻塞模式）时正常调用、不传 timeout 参数；schema 提供 timeout 参数（timed 模式）时传 timeout: -1；未收到用户真实回答前不得继续依赖该回答的动作；pending 不是回答、同意或跳过，收到后应停止推进并等待用户真实回复。

### docs/agents/issue-tracker.md

已有就保留原文，不要换成 GitHub、Gitea 或 Local Markdown 模板。若缺少 DIP 的信号说明，可追加一小节 “DIP signals”，指向 workflow.md，说明 assignee、PR、review、merge、close 的真实信号与受控写操作；不要重复或改写已有约定。

缺失时按选定后端写。GitHub 版以 “# Issue tracker: GitHub” 开头，约定用 gh CLI；Gitea 版以 “# Issue tracker: Gitea” 开头，用 tea 或 REST 读写 issue，PR 正文用 Closes #N 关联，子票正文首行写 Part of #N，阻塞走原生 dependencies；Local Markdown 版以 “# Issue tracker: Local Markdown” 开头，票在 .scratch/<feature>/issues/NN-slug.md，用 Status、Parent、Blocked by，没有 assignee、PR 和 merge，关闭是把 Status 改为 resolved。标题必须与 Matt 模板一致，插件靠它识别后端。

### docs/agents/triage-labels.md

已有就不改。缺失时用 Matt 的表格：五个状态名与 bug / enhancement，默认实际标签同名。不要重命名已有标签；只有 GitHub 或 Gitea 且现有映射使用默认名、并得到用户确认时，才创建缺少的默认标签（GitHub 用 gh label create，Gitea 用 tea labels create）；本地不创建标签。

### docs/agents/domain.md

已有就不改。缺失时写单上下文的根 GLOSSARY.md + docs/adr/ 布局与读取规则；有多个 bounded context 才用 GLOSSARY-MAP.md 指到各上下文的 GLOSSARY.md。

### CLAUDE.md 或 AGENTS.md

按 Matt 的选择规则：有 CLAUDE.md 就改它，否则改 AGENTS.md；都没有先问用户用哪个；不要同时创建两者。

已有 “## Agent skills” 时：保留 Issue tracker、Triage labels、Domain docs 等所有子块的原内容，只有缺 “### Workflow” 才追加它。没有该块时：添加 “## Agent skills”，包含已有摘要的 Issue tracker、Triage labels、Domain docs 子块与 “### Workflow”。

“### Workflow” 只写一句：DIP 的流程与交付/验收约定，见 docs/agents/workflow.md。

## 完成后

- 列出改动与没有改动的既有文件。告诉用户以后直接改 docs/agents/*.md 即可；只有切换 tracker 或重新初始化才需要再跑 /flow-setup。
- 没有实际写入时明确说没有改动，不要声称已完成。
- 不改代码、不提交、不创建 PR、不创建或关闭工单。`,
)
