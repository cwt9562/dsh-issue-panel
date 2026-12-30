# Product

<!-- impeccable:product-schema 1 -->

## Platform

web（DSH Desktop / Web 的右侧栏）

## Users

在 DSH 里使用工单流程的开发者与维护者：他们希望不离开当前会话，就知道每张票走到哪一步、下一步该由谁做什么，
并能直接让一个带对应技能的新会话接手。首次使用时，环境可能还没配好，不一定记得所有 `flow-*` 技能和标签的
含义。

## Product Purpose

Issue面板（DIP）把工单生命周期带进 DSH 侧栏。成功意味着：

- 一眼看清当前工作区的票处于哪个阶段、哪些被阻塞、哪些在等我处理；
- 每张票都知道下一步该用哪个 skill，并能用一次点击开好一个只预填、不自动发送的新会话；
- 一张票的详情能解释“为什么是这个阶段”，给出规格、PR 验收与证据记录，并能在确认后执行真实的
  工单/PR 写操作；
- 初始化和环境问题只用少量核心检查暴露，缺什么、怎么修一眼可见。

## Positioning

`@cwt9562/dsh-issue-panel` 不是又一个工单列表，而是 Matt Pocock 技能体系的流程壳。它沿用 Matt 的
`needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` / `wontfix` 与 `bug` /
`enhancement`，不新增流程阶段标签；阶段由 assignee、PR、评审和关闭信号推导。工单系统（GitHub
Issues、Gitea 与本地 Markdown）仍是唯一事实来源。GitLab 尚未支持。

## Operating Context

- 运行在 DSH 右侧栏，页签由宿主的 `sidebarRightTabs` + `slots` 扩展点注册；
- 顶层页签：Issue / PR / Wiki / 帮助 / 环境检查；PR、Wiki 与帮助仍是置灰占位；
- Issue 面板只做单列树形看板：紧凑工作区信息条、搜索（标题 / 编号）、指派人 / 里程碑单选筛选、
  连成一个按钮组、带数量的五个状态筛选（全部 / 未关闭 / 待收尾 / 已阻塞 / 已关闭，未关闭为默认）、
  清除、带文字的刷新按钮与右侧的登记按钮；
- 宽栏每张票最多两行：第一行是去前导零的编号、标题、中文状态标签与带图标的拆分快捷按钮；第二行是
  指派人、类型、里程碑、其他 tag 与相对更新时间，其他 tag 放不下时收成 `+N`；窄栏（看板宽度
  ≤ 400px）改为固定三条单行：第一行编号 + 标题（单行省略），第二行左侧指派、右侧中文状态与快捷
  按钮，第三行左侧类型、里程碑、其他 tag（其他 tag 溢出收 `+N`）、右侧相对更新时间。窄栏根级无
  子票的行不预留空箭头槽，父票用槽容纳箭头，子票每深一层只缩进 8px，宽栏保留 14px 步长；
  被阻塞时状态标签只显示“被阻塞”，被打回与子票进度只在详情里；
- 状态标签跟随推导阶段，与同一行的主推快捷按钮一致（如待结票 ↔ 结票）；就绪阶段按 tracker 区分
  `ready-for-agent` → 待实现、`ready-for-human` → 待人工，其余阶段显示阶段名（待分析、待补充、
  实现中、待验收、待结票、总票、已关闭、已废弃）；没有状态标签也显示推导阶段；悬停保留
  tracker 原始标签；所有状态标签中文不超过三个字；
- 快捷按钮打开新会话，只填入 `skill + 工单引用 + 标题`（聊聊不带 skill），不自动发送；新会话能力
  不存在时禁用；
- 详情页显示阶段依据、下一步、正文、关系、PR head/评审/检查、本地交付验收记录，以及确认式的真实
  写操作；
- 数据来自 `gh`、Gitea REST（`GITEA_TOKEN` 或 `tea` 登录配置）或 `.scratch/<feature>/issues/*.md`；
  宿主通过 RPC 提供快照，客户端用 React 渲染；
- 面板文案只做中文，结构色走宿主 `--dsw-*` token，语义标签用低饱和固定色。

## Capabilities and Constraints

- 后台：`src/core` 纯推导；`src/adapters` GitHub/Gitea/本地 Markdown；`src/host` RPC、环境检查、运行时技能；
  `src/client` 只依赖 `src/protocol`；
- 写操作：GitHub 或 Gitea 的认领/指派、请求评审、通过/打回、合入、关票；本地追加验收记录或把
  `Status` 设为 `resolved`；每次确认，不写私有流程状态；
- 不新增阶段标签；父票有子票时是总票；未解除阻塞只改徽标并禁用开工；
- 验收绑定当前 PR head；后推 commit 使旧批准失效；
- 环境检查只查工单后端、`/flow-setup` 文档、`flow-*` 技能；
- 没有持久缓存、没有自动后台刷新、没有时间线或图片证据画廊、没有洞察视图；
- 界面只做中文；PR/Wiki/帮助 不可用；GitLab 尚未支持；Gitea 当前读取每个开放 issue 的依赖与关联 PR 的详情/评审。

## Brand Commitments

- 像宿主的一部分：沿用 DSH 的侧栏、深度与主题 token，不另造视觉体系；
- 窄侧栏优先，按钮和标签能省略时不堆叠；
- 如实：解释推导依据，不把没有的证据说成已验证，不假装操作成功。

## Evidence on Hand

- 功能、后端与当前限制：`README.md` / `README.zh-CN.md`；
- 流程与技能契约：`docs/agents/workflow.md`、`src/host/skills/`；
- 阶段与本地记录的纯逻辑测试：`src/core/*.test.ts`。

没有用户反馈、使用数据或截图基线；后续工作不得虚构这些证据。

## Product Principles

1. 下一步一眼可见：阶段、主推技能、在等谁都直接说出来。
2. 行动有根据：写操作绑定真实信号并先确认，证据留在仓库/PR 可查的位置。
3. 不维护第二套状态：不新增阶段标签，不假设本地存在分支或 commit。
4. 出错时给出路：环境检查说清缺什么、怎么修；推导结果给出理由。
5. 能省则省：可选阶段（分析、拆票、指派、验收）不挡主路。

## Accessibility & Inclusion

CUA 验证中发现可访问性树能读出面板的页签、按钮与检查结果；代码使用原生 button/checkbox 语义和
aria 属性。正式的 WCAG 2.2 AA / 键盘全程可达标准尚未写定，待确认。
