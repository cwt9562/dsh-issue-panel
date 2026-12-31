# 本地工单约定

没有可用托管后端时，DIP 读取工作区里的本地 Markdown 工单。约定沿用
Matt 的本地跟踪器结构，流程、验收和记录规则见
[`docs/agents/workflow.md`](agents/workflow.md)。

## 位置

```
<workspaceRoot>/.scratch/<feature>/issues/NN-<slug>.md
```

- 只扫描 `.scratch` 下一层 feature 目录里的 `issues/`；`spec.md` 等文件放在 feature 目录下，
  不要放进 `issues/`；
- `issues/` 下只读 `.md` 文件；`NN` 是同一 feature 内引用用的编号；
- 本地是单人模式：没有 assignee，不记“实现中”，不要求分支、commit 或 SHA。

## 文件格式

```md
# 01 登录修复

Status: ready-for-agent
Parent: 01
Blocked by: 02, 03
Labels: bug, ui
Milestone: v1.8

## 正文 / 规格 / 验收标准

……
```

- 标题取第一个 `#` 一级标题；开头重复了与文件相同的编号（如 `# 01 登录修复`）会去掉；
  没有一级标题时用去掉编号前缀的文件名；
- `Status:` 取第一条（支持 `**Status:**` / `**Status**:`），值转小写；`resolved` 表示已关闭，
  `wontfix` 表示已废弃。`Status:` 的读取不区分是否在 `##` 之后，但请放在头部；
- `needs-triage` / `needs-info` / `ready-for-agent` / `ready-for-human` 沿用 Matt 的分诊含义；
  不新增状态标签或状态值；
- `Parent:` 和 `Blocked by:` 只在第一个 `##` 之前读取。字段值取数字；`Parent:` 只取第一个数字；
- `Labels:`（也接受 `Tags:` / `标签:`）与 `Milestone:`（也接受 `里程碑:`）是可选字段；标签按
  逗号、顿号或分号拆开并去重，`none` / `无` / `-` 表示没有。它们**不参与阶段推导**，但类型
  标签会影响技能建议：带 `bug` 类型标签的票默认走 `/flow-fix`（待分析、待补充、待实现、实现中
  主推它，菜单只保留聊聊与辅助技能）；`Milestone:` 仅用于展示；
- `Parent: 01` 表示本票是同一 feature 内 `01-*.md` 的子票；`Blocked by: 02, 03` 指向同 feature
  的票。父票或阻塞票必须在同一 feature 下存在，否则忽略链接；不存在或跨 feature 的引用不影响读取；
- `Blocked by` 只统计仍未关闭的阻塞票：阻塞票 `resolved` 后自动解除；未关闭的阻塞只显示徽标，
  不改变阶段，但禁用开工技能（通用票的 `flow-impl`、bug 票的 `flow-fix`），原本被阻塞的主推
  改为 聊聊。

## 父子关系

- 父票只要还有子票（无论父票自己的 Status），就作为**总票**：子票未全关时阶段为“总票”，
  主推 聊聊；子票全关后阶段是“待结票”，主推 `/flow-close`；
- 子票本身按自己的 Status、父票或阻塞字段正常推导；子票之间也可以有阻塞边；
- 父票或子票缺失时，能找到的部分照常显示，无法解析的链接给出警告；
- 只保留树形列表：按筛选后保留匹配子票的祖先上下文，不再提供按阶段分组。

## 交付 / 验收记录

记录由 `/flow-impl`、`/flow-fix`、`/flow-verify` 和面板写操作追加到票文件里。主要写中文标题和字段，英文
标题和字段同样识别。一个票可以有多条记录；按 `时间` 升序判断。

```md
## 交付

- 时间：2026-12-28T11:00:00+08:00
- 改动：src/a.ts, src/b.ts
- 证据：.scratch/demo/evidence/01.png
- 谁：阿明
- 备注：可选

## 验收

- 时间：2026-12-28T11:30:00+08:00
- 结论：通过
- 谁：小美
- 备注：可选
```

- 交付标题：`## 交付` 或 `## Handoff`；验收标题：`## 验收` 或 `## Acceptance`（也接受三级标题）；
- 交付字段：`时间`（`Time` / `At`，必须是可解析的时间）、`改动`（`Changed`，列表）、
  `证据`（`Evidence`，列表），可选 `谁`（`By`）、`备注`（`Note`）；
- 验收字段：`时间`、`结论`（`Verdict`：`通过`/`打回`，也识别 `accepted`/`rejected` 等英文同义词），
  可选 `谁`、`备注`；
- 列表用逗号、分号或中文逗号分隔；`改动` 和 `证据` 是相对仓库的路径（证据建议放
  `.scratch/<feature>/evidence/`）；
- 记录必须按时间排序判断：只有当**最后一条记录之前**存在交付时，最后一条验收才生效；
  `通过` → 待结票，`打回` → 待实现（打回标记）。之后的新交付会让旧验收失效；
- 没有有效记录时按 `Status:` 推导：没有/未知 → 待分析，`needs-info` → 待补充，
  `ready-for-*` → 待实现，`resolved` → 已关闭，`wontfix` → 已废弃；
- 面板的本地写操作只做两件事：追加一条验收记录；在已验收时把 `Status:` 改成 `resolved`
  完成结票。不会自动把票文件变成 Git commit 或修改分支。

## 环境检查

环境检查只查会阻塞流程的核心项，其中“工单后端”在本地模式确认 `.scratch` 可读。完整流程约定
请优先读 [`docs/agents/workflow.md`](agents/workflow.md)。
