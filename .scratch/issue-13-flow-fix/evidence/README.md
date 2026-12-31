# #13 flow-fix：实现证据

- 时间：2026-12-31（Asia/Shanghai）
- 分支：`feat/13-flow-fix`
- 实现提交：`0359cca feat(skills): 为 bug 工单新增 flow-fix 专用流程`
- 环境：Node v24.22.3（fnm）、pnpm 11.22.0、DSH Desktop（desktop profile 以 link 指向本 checkout）

## 做了什么

- 新增 `/flow-fix`（中文名「修复」）技能：核对 `bug` 类型与阻塞 → 复现诊断并写 `## 诊断与修复方案` → 用户确认关卡 → 替换为恰好一个 `ready-for-*` → 认领/修复（TDD）→ 交付 PR 或本地 Handoff 后停下，指向 `/flow-verify`；支持中断恢复与退回通用流程。
- autoWorktree 的 worktree 规则抽成 `flow-impl` 与 `flow-fix` 共享模块；开启时两个技能都注入，关闭时都不注入。
- 面板阶段推导：带 `bug` 类型标签的票在待分析/待补充/待实现/实现中主推 `flow-fix`，菜单只保留聊聊与辅助技能；被阻塞时禁用 `flow-fix` 并回退主推为聊聊；enhancement 与无类型票保持原样。
- 同步 `FLOW`/技能清单/环境检查/图标/按钮配色、`flow-guide`、`flow-anything`、`flow-setup` 模板、`docs/agents/workflow.md` 与中英文 README。
- 新增/更新阶段推导、技能契约、worktree 注入、注册、发布契约、快捷按钮与配色的测试。

## 验证

### 1. 干净检出 `pnpm check`

在从实现提交创建的临时 detached worktree 里运行 `pnpm check`（不包含主工作区中其它会话产生的未跟踪文件），退出码 0：Prettier、ESLint、typecheck、dependency-cruiser、文件大小检查与测试全部通过；41 个测试文件、333 个测试全部通过（含 release contract 测试）。

证据：[check.txt](check.txt)、[check.exit](check.exit)。

说明：主工作区当时还有其它会话的未跟踪文件（`.scratch/33-floating-suggestions/index.html`、`.tmp/find-question.cjs`、另一 worktree），它们会让全局格式化/lint 报错；这些文件不属于本票且未纳入提交，所以用干净 worktree 验证本分支。

### 2. 构建与构建产物注册

- `pnpm build` 成功，生成 `lib/index.js` 与 `lib/client.js`：[build.txt](build.txt)。
- 用假 DSH context 导入真实构建产物 `lib/index.js` 并调用 `apply`，全部 PASS：[registration-check.mjs.txt](registration-check.mjs.txt)、[registration-check.txt](registration-check.txt)。
  - 默认配置与 `{ autoWorktree: true }` 都注册 12 个技能，包含 `flow-fix`。
  - 默认 `flow-fix` 正文不含 worktree 规则，且带无限等待与下一步建议块约定。
  - 开启 autoWorktree 时 `flow-impl` 与 `flow-fix` 都注入命名、类型、复用/冲突与创建路径规则，其它技能正文不变。

### 3. 阶段推导与面板渲染（真实快照 + 合成对照）

- 用生产 `src/core/stage.ts` 的 `deriveStage` 计算：真实 OPEN 的 enhancement #9 快照仍主推 `flow-triage-grill`，菜单保留定票；按 #14 真实信号构造的 OPEN bug 票（#14 目前已被关闭，故快照为合成 OPEN）在待分析/待实现/实现中主推 `flow-fix`，菜单不含通用流程技能；被阻塞 bug 票主推回退为 `chat` 且 `flow-fix` 进入 `disabledSkills`。证据：[github-9-enhancement.json](github-9-enhancement.json)、[derive-stage.mjs.txt](derive-stage.mjs.txt)、[derive-stage.txt](derive-stage.txt)。
- 用生产 `buildIssueViews` + `QuickButton` + `statusTagFor` 在 jsdom 渲染同样的视图：enhancement 主按钮「分析」（sparkle 图标），菜单含「分析」「定票」；bug 主按钮「修复」（bug 图标），提示词为 `/flow-fix #14「现在不会自动修改指派人」`，菜单为「聊聊 / 修复 / 诊断 / 调研 / 原型 / 寻路」，不再出现定票、拆票、指派、实现或 triage-grill。证据：[panel-render.test.tsx.txt](panel-render.test.tsx.txt)、[panel-render.txt](panel-render.txt)。

### 4. 自动化测试覆盖

- `src/core/stage.test.ts`：bug 票在待分析/待补充/待实现/实现中的主推与精确菜单、待验收/待结票不变、enhancement 与无类型票不变、本地 bug 票、被阻塞 bug 票禁用与回退。
- `src/host/skills/skill-contract.test.ts`、`flow-fix.test.ts`、`flow-skills.test.ts`、`index.test.ts`、`register.test.ts`：技能正文契约、12 个技能清单、无限等待、worktree 注入、文档/模板同步。
- `src/client/quick-button.test.tsx`、`action-colors.test.ts`：`flow-fix` 的「修复」文案、bug 图标、提示词、菜单与实现色。
- `scripts/release-contract.test.ts`：发布产物包含 `flow-fix`。

## 未验证项

- **真实 DSH 面板截图**：未验证。当前运行的 DSH Desktop 进程在本次修改前已启动，desktop profile 没有启用 HMR/插件热重载；本会话没有重启用户正在使用的 DSH（会打断其它会话），因此没有重启后的真实面板截图。已用构建产物的真实 `apply`、生产 `deriveStage` + `QuickButton` 渲染与自动化测试代替；重启/重载 DSH 后预期面板按上述显示。
- **模型真实执行 `/flow-fix`**：未在真实新会话里让模型完整走一遍诊断→确认→修复→交付；由技能正文与契约测试覆盖。
- **Gitea / 本地 Markdown 的真实端到端**：未验证（本环境没有可用 Gitea 仓库与凭据，本地证据脚本只覆盖 GitHub 数据形状）；路由与技能文本由单测覆盖。
- **`/flow-fix` 的真实认领与 PR 交付**：本轮没有用 `/flow-fix` 处理真实 bug 工单（避免制造额外工单）；规则由技能契约测试覆盖。
