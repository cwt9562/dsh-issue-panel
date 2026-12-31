# GitHub / Gitea 后端一次性工作区演练

> 环境说明：以下场景使用一次性工作区内的本地 `gh` / `tea` 桩作为后端 CLI。桩程序只记录命令并把创建结果落到各工作区的 `tracker/`，不连接真实 GitHub/Gitea。验证的是更新后的 `flow-to-issue` 技能是否按映射检查标签、发出带正确标签的创建命令，并在映射或写入失败时停止；真实远端服务的 API/认证可用性不在本演练覆盖范围。

演练由独立子代理读取 `src/host/skills/flow-to-issue.ts` 中更新后的技能全文后执行；每个场景使用独立工作区和自定义映射。

| 场景                 | 后端 / 标签映射                                                       | 用户消息要点                               | 实际结果                                                                                          | 证据                                                                                   |
| -------------------- | --------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `gh-bug`             | GitHub 桩；`bug → kind/bug`、`enhancement → kind/feature`             | 保存设置后页面空白并报 TypeError，要求修复 | 未提问；先 `gh label list`，再创建问题，标签为 `needs-triage`、`kind/bug`，恰好一个类型标签       | `dry-run-backends/gh-bug.calls.log`、`dry-run-backends/gh-bug.issue.txt`               |
| `gitea-feature`      | Gitea 桩；`bug → type/bug`、`enhancement → type/feature`              | 只能按标题搜索，要求增加按标签筛选         | 未提问；先 `tea labels list`，再创建问题，标签为 `needs-triage`、`type/feature`，恰好一个类型标签 | `dry-run-backends/gitea-feature.calls.log`、`dry-run-backends/gitea-feature.issue.txt` |
| `gh-missing-label`   | GitHub 桩；远端标签只有 `needs-triage`、`kind/bug`，缺 `kind/feature` | 明确的 enhancement                         | 检查标签后发现 `kind/feature` 不存在，未调用创建，未建票；说明缺少的标签                          | `dry-run-backends/gh-missing-label.calls.log`、`dry-run-backends/absence.txt`          |
| `gh-partial-mapping` | GitHub 桩；映射表只有 `bug → kind/bug`，缺 `enhancement` 行           | 明确的 bug                                 | 因映射缺一个类型角色，未调用任何后端命令，未建票；要求先补齐 mapping                              | `dry-run-backends/absence.txt`（无 `calls.log`、无 tracker 文件）                      |
| `gh-write-failure`   | GitHub 桩；标签齐全，但创建命令返回 HTTP 422                          | 明确的 bug                                 | 尝试创建后收到 422；报告“登记未完成，未创建工单”，未编造成功                                      | `dry-run-backends/gh-write-failure.calls.log`、`dry-run-backends/absence.txt`          |

成功场景的调用日志中，`gh issue create` / `tea issues create` 均只带 `needs-triage` 与一个映射后的类型标签，没有 `ready-for-*`、没有 `--assignee`，没有发起分析或后续阶段操作。

## 限制

真实远端 GitHub/Gitea 的认证、权限、API 和网络路径没有连接；这些结果证明的是技能在本仓库约定下生成的后端命令与标签结果。
