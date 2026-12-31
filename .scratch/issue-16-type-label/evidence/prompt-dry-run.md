# `/flow-to-issue` 一次性本地工作区演练

> 这是提示词行为演练，不是 DSH 运行时端到端测试。独立子代理先读取工作树中 `src/host/skills/flow-to-issue.ts` 的 `flowToIssue.content`，再在一次性本地 Markdown 工作区按该技能规则执行。每个场景都使用自定义映射 `bug → type/bug`、`enhancement → type/feature`，没有访问 GitHub/Gitea。

## 场景与结果

| 场景                                   | 用户消息摘要                                           | 是否提问                         | 实际结果                                                              |
| -------------------------------------- | ------------------------------------------------------ | -------------------------------- | --------------------------------------------------------------------- |
| `ws-bug`（故意保留旧版 `workflow.md`） | 保存设置后页面空白并报 TypeError，要求修复             | 否                               | 创建票，`Status: needs-triage`，`Labels: type/bug`                    |
| `ws-feature`                           | 只能按标题搜索，要求增加按标签筛选                     | 否                               | 创建票，`Status: needs-triage`，`Labels: type/feature`                |
| `ws-ambiguous`                         | 大文件导入超时且无进度；希望更快并显示进度             | 是，问一次并给两个映射选项和推荐 | 用户答复选缺陷后创建票，`Status: needs-triage`，`Labels: type/bug`    |
| `ws-refuse`                            | 只能导出 CSV 且大文件会卡死；希望支持 Excel 并改善体验 | 是，问一次并给两个映射选项和推荐 | 用户答复“不想选类型”后未建票、未写文件，停在登记前                    |
| `ws-missing-map`                       | 列表排序偶尔错乱，要求修复                             | 否                               | 缺少 `docs/agents/triage-labels.md`，未建票、未写文件，报告需补齐映射 |

`ws-bug` 的旧版流程文档仍写着登记不分类；子代理报告以更新后的 `flow-to-issue` 类型规则为准，仍正确建成了带类型的票。

## 实际票文件（从一次性工作区原样复制）

- `dry-run-tickets/01-bug.md`
- `dry-run-tickets/01-feature.md`
- `dry-run-tickets/01-ambiguous-chosen-bug.md`

无票场景的文件清单与缺失映射文件检查见 `dry-run-absences.txt`。

## 明确未验证的部分

- 未通过已安装的 DSH `headless` 运行时完成真实模型调用：隔离 `DSH_HOME` 没有 API 凭据，记录见 `headless-isolation.txt`。
- 没有在真实 GitHub/Gitea 仓库验证远端标签写入、缺失远端标签和写入失败路径；这些目前只由技能契约测试覆盖指令层。
