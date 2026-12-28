# Product

<!-- impeccable:product-schema 1 -->

## Platform

web（DSH Desktop / Web 的右侧栏）

## Users

在 DSH 里使用工单流程的开发者与维护者：他们希望不离开当前会话，就知道每张票走到哪一步、下一步该由谁做什么，
并能直接让一个带对应技能的新会话接手。首次使用时，环境可能还没配好，不一定记得所有 `flow-*` 技能和标签的
含义。

## Product Purpose

Issue Flow 把工单生命周期带进 DSH 侧栏。成功意味着：

- 一眼看清当前工作区的票处于哪个阶段、哪些被阻塞、哪些在等我处理；
- 每张票都知道下一步该用哪个 skill，并能用一次点击开好一个只预填、不自动发送的新会话；
- 一张票的详情能解释“为什么是这个阶段”，给出规格、PR 验收与证据记录，并能在确认后执行真实的
  工单/PR 写操作；
- 初始化和环境问题只用少量核心检查暴露，缺什么、怎么修一眼可见。

## Positioning

`@cwt9562/dsh-issue-flow` 不是又一个工单列表，而是 Matt Pocock 技能体系的流程壳。它沿用 Matt 的
`needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` / `wontfix` 与 `bug` /
`enhancement`，不新增流程阶段标签；阶段由 assignee、PR、评审和关闭信号推导。工单系统（GitHub
Issues、Gitea 与本地 Markdown）仍是唯一事实来源。GitLab 尚未支持。

## Operating Context

- 运行在 DSH 右侧栏，页签由宿主的 `sidebarRightTabs` + `slots` 扩展点注册；
- 顶层页签：Issue / PR / Wiki / 环境检查；PR 与 Wiki 仍是置灰占位；
- Issue 面板只做流程看板：默认树形，可切按阶段分组；搜索、阶段筛选、“需要我处理”、显示已关闭、
  登记按钮与每票快捷按钮；每行开头显示工单编号，并展示标签与里程碑；
- 快捷按钮打开新会话，只填入 `skill + 工单引用 + 标题`（Chat 不带 skill），不自动发送；新会话能力
  不存在时禁用；
- 详情页显示阶段依据、下一步、正文、关系、PR head/评审/检查、本地交付验收记录，以及确认式的真实
  写操作；
- 数据来自 `gh`、Gitea REST（`GITEA_TOKEN` 或 `tea` 登录配置）或 `.scratch/<feature>/issues/*.md`；
  宿主通过 RPC 提供快照，客户端用 React 渲染；
- 面板文案只做中文，主题颜色走宿主 `--dsw-*` token。

## Capabilities and Constraints

- 后台：`src/core` 纯推导；`src/adapters` GitHub/Gitea/本地 Markdown；`src/host` RPC、环境检查、运行时技能；
  `src/client` 只依赖 `src/protocol`；
- 写操作：GitHub 或 Gitea 的认领/指派、请求评审、通过/打回、合入、关票；本地追加验收记录或把
  `Status` 设为 `resolved`；每次确认，不写私有流程状态；
- 不新增阶段标签；父票有子票时是总票；未解除阻塞只改徽标并禁用开工；
- 验收绑定当前 PR head；后推 commit 使旧批准失效；
- 环境检查只查工单后端、`/flow-setup` 文档、`flow-*` 技能；
- 没有持久缓存、没有自动后台刷新、没有时间线或图片证据画廊、没有洞察视图；
- 界面只做中文；PR/Wiki 不可用；GitLab 尚未支持；Gitea 当前读取每个开放 issue 的依赖与关联 PR 的详情/评审。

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
