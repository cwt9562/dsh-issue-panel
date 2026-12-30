# 术语表

本表收录 DIP 的术语以及承载它们的代码。流程本身见
[`docs/agents/workflow.md`](docs/agents/workflow.md)。

| 术语                             | 含义                                                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **DIP / Issue面板**              | DSH 插件 `@cwt9562/dsh-issue-panel`，提供流程面板与运行时 `flow-*` 技能。                                                                                                                 |
| **流程技能 / flow skill**        | 插件在运行时注册的、用户可调用的技能，名字以 `flow-` 开头；完整列表见 README。                                                                                                            |
| **阶段 / stage**                 | `Stage` 中派生出来的生命周期状态（`needs-triage`、`needs-info`、`ready`、`in-progress`、`awaiting-acceptance`、`closing`、`umbrella`、`closed`、`abandoned`）。它是视图，不是保存的标签。 |
| **主推技能 / primary skill**     | 当前阶段下快捷按钮正面显示的技能；没有合适技能时显示 **Chat**。                                                                                                                           |
| **技能菜单 / skill menu**        | 快捷按钮箭头打开的下拉。**Chat** 永远第一，其余是与阶段匹配的技能；被阻塞的开工技能置灰。                                                                                                 |
| **Chat**                         | 不带 skill 手势开新会话，预填一句简短话题。它不修改工单。                                                                                                                                 |
| **快照 / snapshot**              | 读取当前工作区工单系统一次的结果：`WorkflowSnapshot` 包含 `IssueView[]`、后端身份、读者、读取时间、警告以及本次响应是否来自缓存（`fromCache`）。它是派生的读取状态，不是流程状态。        |
| **快照缓存 / snapshot cache**    | 每个工作区保存的最近一次成功快照，最多可用 1 小时（TTL）。缓存命中时无需远程读取；它绝不用于校验或执行写操作。                                                                            |
| **缓存命中 / cache hit**         | 不进行远程读取、直接用已存快照构造的响应；`fromCache` 为 true。                                                                                                                           |
| **过期回退 / stale fallback**    | 远程刷新失败时返回上次成功快照并给出警告，`fromCache` 仍为 true。                                                                                                                         |
| **工单视图 / issue view**        | `IssueView`：归一化工单加上派生的 `StageInfo`、子票进度与 `needsMe`。                                                                                                                     |
| **树形布局 / tree layout**       | Issue 看板的列表布局：父子票嵌套、可折叠。筛选时保留匹配票的祖先。                                                                                                                        |
| **总票 / umbrella ticket**       | 拥有子票的父票。子票未全关时显示进度并主推 Chat；全关后进入 `closing`。                                                                                                                   |
| **阻塞 / blocked**               | 至少有一个未关闭阻塞项的票。是活跃票的独立筛选桶，并在行内用它覆盖原始状态标签；不改变阶段，但禁用开工技能。                                                                              |
| **需要我处理 / needs me**        | 基于当前 GitHub 登录的阶段感知筛选：可接的未指派票、待验收/待结票、作者被打回或待补信息、指定评审人等。本地没有登录身份，恒为 false。                                                     |
| **交付记录 / handoff record**    | 本地票的交付记录（`## 交付` / `## Handoff`），含时间、改动文件与证据路径。新的交付会让旧验收失效。                                                                                        |
| **验收记录 / acceptance record** | 本地票的结论记录（`## 验收` / `## Acceptance`），含时间与 `通过`/`打回`；必须有更早的交付才有效。                                                                                         |
| **证据 / evidence**              | 证明行为的仓库相对路径或记录（截图、日志、命令输出）。交付记录列出它，验收核对它。                                                                                                        |
| **当前 head / current head**     | PR 的 `headRefOid`。验收绑定在它上面；后推 commit 会使旧批准失效。                                                                                                                        |
| **待结票 / closing**             | 已验收版本还需合入，或已合入但票还没关；由 `flow-close` 处理这一人工关卡。                                                                                                                |
| **本地后端 / local backend**     | `.scratch/<feature>/issues/NN-slug.md` 票源。单人、无 assignee、不显示“实现中”；详见 `docs/local-issues.md`。                                                                             |
| **环境检查 / environment check** | 核心阻塞项视图：工单后端、初始化文档、`flow-*` 技能、DSH 新会话能力；可重新检查。                                                                                                         |
| **关卡 / gate**                  | 必须停下来让用户决定的点：定票确认、验收结论、合入/关票。                                                                                                                                 |
| **阶段辅助 / stage helper**      | 阶段内按需使用的 Matt 技能（如 `tdd`、`diagnosing-bugs`、`code-review`、`handoff`），不属于 `flow-*` 流程阶段。                                                                           |
| **导航 / flow guide**            | `/flow-guide`，只读回答“下一步是什么、用哪个技能”，不修改工单。                                                                                                                           |
| **总入口 / flow anything**       | `/flow-anything`，聊天调度器：推进一个阶段，在下一个关卡停下。                                                                                                                            |
