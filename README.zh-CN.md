# DSH Issue Panel（Issue面板，DIP）

Issue面板（DIP）是 DeepSeek Harness（DSH）的右侧栏插件：不离开当前会话，就能把工单按一条清晰的
流程推进。工单系统仍是唯一事实来源——Matt Pocock 的分诊标签、assignee、Pull Request、review 和
关闭信号决定工单走到哪一步。DIP **不新增流程阶段标签**。

[English](README.md)

## 做什么

在右侧栏点击 `+`，选择 **Issue面板**。面板顶部有 **Issue / PR / Wiki / 帮助 / 环境检查** 五个页签；
PR、Wiki 和帮助目前是置灰的占位入口。

Issue 页签是一张流程看板：

- **单列树形列表**：父子票嵌套、可展开/折叠；只有父票显示折叠箭头，筛选时保留祖先作为上下文。宽栏保留原来的 14px 层级步长；窄栏根级无子票的行不预留空箭头槽，父票用 16px 槽容纳箭头，子票每深一层只缩进 8px。
- 紧凑工作区信息条：工作区名、后端、数据时间、带图标和文字的**刷新**与右侧的**登记**。
- 搜索只匹配标题或编号；指派人、里程碑都是单选下拉，分别包含**未指派**和**无里程碑**。
- 连成一体的状态按钮组有五个选项：**全部**、**未关闭**（默认）、**待收尾**（待验收 + 待结票）、
  **已阻塞**（有未关闭阻塞的活跃票）、**已关闭**（已关闭 + 已废弃）。每个选项带数量，数量按其它
  筛选条件计算；**全部**统计这些筛选后的每一张票。**清除**会重置所有筛选和状态选项。
- 宽栏每张票最多两行。第一行：`#1`（不补零）与标题，右侧是中文状态标签和拆分快捷按钮；第二行：
  指派人、类型、里程碑、其他 tag，右侧是相对更新时间。其他 tag 放不下时收成 `+N`。被阻塞时只显示
  **被阻塞**，不显示原始状态标签；被打回和子票进度只在详情里。只有编号和标题能打开详情。
- 看板容器宽度不超过 400px 时（包括 300px 最小右栏），每张票改为固定的三条单行：第一行编号 + 标题
  （标题单行省略，悬停看完整文字）；第二行左侧指派人，右侧中文状态标签和拆分快捷按钮；第三行左侧
  类型、里程碑和其他 tag（其他 tag 放不下时收成 `+N`），右侧相对更新时间。没有标签时第三行仍保留
  时间。窄栏根级叶票不预留空箭头槽；父票用 16px 槽容纳箭头，子票每深一层只缩进 8px。
- 状态标签跟随推导阶段：待分析、待补充、待实现 / 待人工、实现中、待验收、待结票、总票、
  已关闭、已废弃。就绪阶段按 tracker 的 `ready-for-agent` / `ready-for-human` 区分**待实现** /
  **待人工**，没有状态标签时也显示推导阶段。通用票的快捷按钮文案与阶段对应（分析 / 实现 /
  验收 / 结票 / 聊聊）；bug 票的阶段标签不变，快捷按钮为**修复**（`/flow-fix`）。类型和其他
  tag 保留原文，悬停状态标签可看 tracker 原始状态名。
- **登记**按钮：开新会话并预填 `/flow-to-issue`。
- 每张票**一个快捷按钮**：正面是当前阶段的主推技能，点击即用该技能开新会话；箭头打开下拉，
  **聊聊置顶**，下面是当前阶段可用的流程技能和阶段辅助技能。提示词只包含 skill 手势、工单引用
  和标题，只预填不自动发送。主按钮、箭头和菜单项都带图标。未解除阻塞时，开工选项会被置灰。
  bug 票在待分析 / 待补充 / 待实现 / 实现中主推 `/flow-fix`，下拉只保留聊聊和阶段辅助技能；
  通用流程技能仍可在会话里显式输入调用。
- 点击编号或标题进入详情：阶段与推导依据、下一步、正文、父子关系、关联 PR（head、检查、验收结论）、
  本地交付/验收记录，以及受控写操作。GitHub 写操作包括认领/指派、请求评审、验收通过、打回、合入、
  关票；本地写操作是追加验收记录或把 `Status` 改为 `resolved`。每次写入前都会确认，写的是
  工单系统/PR 本身的信号，不保存插件私有流程状态。

**环境检查**只看三个核心阻塞项：工单后端、`/flow-setup` 文档、`flow-*` 技能；可随时重新检查。

## 流程技能

插件运行时注册以下技能：

| 技能                | 中文   | 作用                                                     |
| ------------------- | ------ | -------------------------------------------------------- |
| `flow-to-issue`     | 登记   | 记录原始现状与需求，只建 `needs-triage` 票               |
| `flow-triage-grill` | 分析   | 查现状、盘问决策、诊断与探路                             |
| `flow-fix`          | 修复   | bug 专用流程：诊断、确认根因/修复方案/验收要点并修复交付 |
| `flow-to-spec`      | 定票   | 复述需求并确认，写定版规格和验收标准                     |
| `flow-to-tickets`   | 拆票   | 拆成可独立交付的子票并声明阻塞边                         |
| `flow-assign`       | 指派   | 设置实现者与合适的 `ready-for-*` 标签                    |
| `flow-impl`         | 实现   | TDD、端到端实测证据、commit，并交付 PR 或本地 Handoff    |
| `flow-verify`       | 验收   | 对固定版本按验收标准复核，通过或打回                     |
| `flow-close`        | 结票   | 合入已验收版本并关票                                     |
| `flow-setup`        | 初始化 | 在已有 Matt setup 上增量补充 DIP 文档                    |
| `flow-guide`        | 导航   | 只读回答“下一步是什么、该用哪个技能”                     |
| `flow-anything`     | —      | 聊天里的总入口调度器：一次推进一个阶段，到人工关卡就停   |

常规路径是 `登记 → [分析] → 定票 → [拆票] → [指派] → 实现 → [验收] → 结票`，方括号内为可选步骤。
定票确认、验收与合入/关票是人工关卡。commit 属于实现阶段，PR 是实现的出口；验收绑定当前 PR head，
后推 commit 会让旧批准失效。别人实现时验收必做。

带 `bug` 类型标签的票默认走专用技能 `/flow-fix`，从诊断到修复交付：复现与诊断 → 确认根因、
修复方向与验收要点 → 设置 `ready-for-*` → 认领并修复 → 交付 ready PR 或本地 Handoff 后停下。
之后仍共用 `/flow-verify` 与 `/flow-close`。通用流程技能在 bug 票上仍可显式调用，但面板菜单
不再默认列出。

Matt 原有技能继续按需用作辅助：`grilling`、`diagnosing-bugs`、`research`、`prototype`、
`wayfinder`、`tdd`、`code-review`、`pr`、`handoff`、`wait-what`、`retro`。没有覆盖 Matt 的
`ask-matt`，DIP 自己的导航技能是 `flow-guide`。端到端验证是共用检查表，不单列技能。

仓库内的完整约定见 [`docs/agents/workflow.md`](docs/agents/workflow.md)。`/flow-setup` 会写入或更新
`docs/agents/` 下的文档、`AGENTS.md` 指针，以及 GitHub 或 Gitea 模式下缺少的默认标签；它先探索、
展示草稿，得到确认后再写入。

`/flow-setup` 兼容已有的 Matt setup：它把现有的
`docs/agents/{issue-tracker,triage-labels,domain}.md`、`CLAUDE.md`/`AGENTS.md` 中的
`## Agent skills` 块以及自定义选项当作权威。它只补缺失的 DIP workflow 文档和
`### Workflow` 指针，不替换 Matt 的文件、不重写模板、不重置自定义标签映射。**它不会在打开文件夹时
自动运行**，需要在那个仓库的会话里手动调用。已有 Matt setup 时，打开 GitHub、Gitea 或本地 Markdown
仓库面板就能读票；`/flow-setup` 只是补上流程文档。

## 后端

- **GitHub**：用 `gh` 读取（GraphQL 的 issue/PR 快照）和写入，不新增标签。阶段从标签、assignee、
  PR 的 draft/就绪状态、当前 head 的评审、合入与关闭信号推导。
- **Gitea**：通过 REST API 读取（分页的 issue 和 PR；只对关联 PR 补详情与评审；对开放的 issue 查依赖），
  并通过 REST 写入指派、评审、合入与关闭信号。令牌优先取 `GITEA_TOKEN`，否则用 `tea` 的
  `config.yml` 里与 remote 主机匹配的登录（Windows 在 `%LOCALAPPDATA%\tea\config.yml`，其他平台常见
  为 `$XDG_CONFIG_HOME/tea/config.yml`）；令牌不会打印。沿用仓内的 `Part of #N`（子票正文首行）与
  PR 正文 `Closes #N` 约定；阻塞读 Gitea 原生依赖。每个开放的 issue 各有一次依赖请求，票多时刷新会慢一些。
- **本地 Markdown**：`.scratch/<feature>/issues/NN-slug.md`，使用 `Status:`、`Parent:`、
  `Blocked by:` 以及追加式交付/验收段落。本地是单人模式：没有 assignee，不显示“实现中”，
  不要求分支、commit 或 SHA。见 [`docs/local-issues.md`](docs/local-issues.md)。

目前还不支持 GitLab。如果仓库的 `docs/agents/issue-tracker.md` 声明了 GitLab 或其他不支持的 tracker，
面板和环境检查会明确说明，而不是显示空的本地看板；现有 tracker 文档保持不动。每个工作区的最近一次成功
快照会在 DSH 用户级存储中保留最多 1 小时（服务不可用时退回内存），TTL 内重开面板不再远程读取；**刷新**
始终读取当前状态，写操作在确认和校验前都会强制刷新，打开写确认框也只用实时快照。过期或强制刷新失败时，
界面展示上次成功快照并给出警告。本地 Markdown 不缓存。issue 列表可见时面板每 60 秒强制刷新一次，
面板隐藏、切到其他页签或进入详情时暂停，返回列表立即刷新。

有子票的父票是**总票**：子票未全关时显示进度、主推 聊聊；全关后进入**待结票**，主推 `/flow-close`。
未解除的 `Blocked by` 只显示徽标，不改变阶段；需要开工的技能会被禁用，原本被阻塞的主推改为 聊聊。

## 安装与试用

需要提供 `slots`、`sidebarRightTabs`、`uiWorkspace`、`connection`、`subprocess` 和 `skills` 服务的
DSH；开发需要 Node 24 与 pnpm 11。包名是 `@cwt9562/dsh-issue-panel`，显示名是 **Issue面板**，
简称 **DIP**。

当前 checkout 已通过本地链接装进 desktop profile。其他 profile 可以这样安装：

```bash
dsh plugin --profile <profile> add link:<checkout 的绝对路径>
```

也可以在 DSH 的插件页把本文件夹作为本地插件安装。包发布到 npm 后可按包名安装：

```bash
dsh plugin --profile <profile> add @cwt9562/dsh-issue-panel
```

然后在右侧栏的 `+` 菜单里选择 **Issue面板**。从改名前的版本升级后，重新打开一次页签即可。
在仓库会话里运行一次 `/flow-setup` 补充或刷新流程文档。已有 Matt setup 且 tracker 是 GitHub、
Gitea 或本地 Markdown 时，运行 setup 前面板已经可以读票，setup 只补 DIP 那一层；本仓库两件事
都已经完成。

## 开发

```bash
pnpm install
pnpm build          # lib/index.js 与 lib/client.js
pnpm check          # 格式、lint、类型、依赖方向、文件大小、测试与覆盖率
pnpm test:watch
pnpm dev            # 构建监听；脚本会打印 HMR 配置说明
```

架构概览：

- `src/protocol`：共享名称、类型、RPC 方法和 `evaluatePr`。
- `src/core`：纯阶段推导、技能建议、本地记录解析与写入。
- `src/adapters`：GitHub（`gh`）、Gitea（REST）与本地 Markdown 的读写。
- `src/host`：DSH 入口——运行时技能注册、RPC、环境检查和写操作。
- `src/client`：React 面板；用户可见文案集中在 `src/client/messages.ts`，颜色走 DSH 的 `--dsw-*`
  变量。

规范与发布说明见 [`CONTRIBUTING.md`](CONTRIBUTING.md)，文档索引见
[`docs/README.md`](docs/README.md)。

## 当前限制

- 界面只做中文（`locale/` 目录里的双语文件是包的元数据）。
- PR、Wiki、帮助页签是置灰占位。
- GitLab 尚未支持。
- 暂时不读取 Matt 自定义 `triage-labels.md` 映射里的非默认标签名（默认五个标签可用）；已有映射不会
  被覆盖。
- Issue 看板没有洞察视图；目前没有时间线视图或图片证据画廊，详情以文本展示 PR 验收状态与本地记录。
- 快捷按钮依赖 DSH 的新会话能力；能力缺失时按钮禁用，环境检查会报告失败。
