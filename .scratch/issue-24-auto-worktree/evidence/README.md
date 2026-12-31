# Issue #24 实现证据

- 时间：2026-12-31（Asia/Shanghai）
- 环境：Windows，Node v24.22.3（fnm），pnpm 11.22.0，DSH Desktop（profile 启用 forge 套件）
- 分支：`feat/24-auto-worktree`（基于 `origin/main` `80e6c1c`）
- 实现 worktree：`.agents/worktrees/feat/24-auto-worktree`（本次实现本身按新规则手动创建，验证路径与分支规则可用）
- PR：#31 https://github.com/cwt9562/dsh-issue-panel/pull/31

## 做了什么

- 新增 zod 配置 `autoWorktree: boolean`（默认 `false`）；Host 入口导出 `Config`，`apply` 读取配置并传给技能注册。
- `flow-impl` 正文按配置生成：关闭时与旧版一致，开启时追加完整 worktree 规则（命名/父子/类型/fetch 基准/DSH 开关两条路径/复用与冲突/PR 关联）。
- 更新 `AGENTS.md`（`<fix|feat|chore>/<ticket>-<slug>`、slug 必填）、`docs/agents/workflow.md`（Worktrees 章节与配置示例）、`flow-setup` 模板。
- 新增 `src/host/config.test.ts`、`src/host/skills/flow-impl.test.ts`、`src/host/skills/register.test.ts`。

## 验证证据

### 1. `pnpm check`（[check.txt](check.txt)、[check.exit](check.exit)）

退出码 0；Prettier、lint、typecheck、dependency-cruiser、文件体积检查通过；34 个测试文件、291 个测试全部通过。

### 2. 构建（[build.txt](build.txt)）

`pnpm build` 成功，生成 `lib/index.js` 与 `lib/client.js`。

### 3. 构建产物加载与技能注册（[registration-check.mjs.txt](registration-check.mjs.txt)、[registration.txt](registration.txt)）

用 Node 24 导入构建后的 `lib/index.js`，以假 DSH context 调用真实 `apply`：

- `Config.parse({})` 得到 `autoWorktree = false`；接受 `true`；拒绝非布尔值；
- 默认配置注册 11 个技能，`flow-impl` 正文保持原样、不含 worktree 规则；
- `{ autoWorktree: true }` 时注册 11 个技能，只有 `flow-impl` 正文变化，包含命名、类型映射、父子归属、复用/冲突、fetch 失败停止、DSH 开关两条路径、PR 关联等全部规则；其他技能内容不变；无限等待规则仍在。

### 4. git worktree 场景（[git-worktree-check.sh.txt](git-worktree-check.sh.txt)、[git-worktree-check.txt](git-worktree-check.txt)）

在临时 bare origin + clone 仓库中按规则执行命令，全部 PASS：

- 只 `git fetch origin main`；fetch 后 `origin/main` 为最新提交，本地 `main` 引用不变；
- `git worktree add .agents/worktrees/feat/24-auto-worktree -b feat/24-auto-worktree origin/main` 成功，目录与分支正确、基点等于更新后的 `origin/main`、主检出保持干净（池被 `.agents/worktrees/.gitignore` 忽略）；
- 已登记 worktree 可按 `git worktree list` 识别复用；
- 同名分支已存在但没有 worktree 时可直接用该分支挂出复用；
- 目标路径被占用（非空且非登记 worktree）与同名分支被其它 worktree 检出时 git 拒绝；
- fetch 失败（远端不可达）时本地 `main` 不变、失败路径未创建。

### 5. PR 自动关联（[pr-association.txt](pr-association.txt)）

- 本次会话 `cwd` 是主检出，但 `git push -u origin feat/24-auto-worktree` 与 `gh pr create` 均在 worktree 目录内通过 bash workdir 执行；
- 创建 PR #31 后，GH 的 `closingIssuesReferences` 为 `[24]`（PR 正文 `Closes #24`）；
- 当前 DSH 会话的 projection cache `forgeChangeRequests` 自动出现绑定 `https://github.com/cwt9562/dsh-issue-panel/pull/31`，`origin: created`，并记录 push 分支 `feat/24-auto-worktree`；
- 说明在 worktree 目录里执行 push/开 PR，DSH 会话↔PR 自动关联仍然生效（本次实测的是“会话在主检出、命令在 worktree 目录”的路径；DSH 用 `enter_worktree` 把会话本身切进 worktree 的路径见未验证项）。

## 验收标准对照

1. 配置存在、布尔、默认 false；关闭时 `flow-impl` 正文与旧版一致且不含 worktree 规则；`docs/agents/workflow.md` 写明配置示例 —— 配置测试 + 构建产物注册验证 + 文档测试。
2. 开启后的提示词要求只 fetch 默认分支、基于 `origin/<默认分支>` 创建 `<type>/<N>-<slug>` 分支与 `.agents/worktrees/<type>/<N>-<slug>` 目录、本地 `main` 不变 —— 提示词测试 + git 场景实测命令。
3. 类型映射 `bug → fix`、`enhancement → feat`、否则 `chore`；slug 必填 —— 提示词与测试。
4. 子票默认继承父票；显式「这张子票单独建 worktree」时用子票编号与标题 —— 提示词与测试（未让真实模型在会话中执行）。
5. 有 `enter_worktree` 工具用 DSH 创建并进入；没有时 `git worktree add` 且 cwd 不切换、后续命令在 worktree 目录执行 —— 提示词与测试；git 路径已在场景中实测，DSH `enter_worktree` 创建路径未在真实会话实测。
6. fetch 失败停下报错、不创建、不回退旧的本地 `main` —— 提示词测试 + git 场景实测。
7. 复用/冲突规则（当前会话、已登记 worktree、已有分支挂出、路径/分支冲突、跨 worktree 会话） —— 提示词与测试；路径/分支冲突与复用命令已用场景实测；跨 worktree 会话边界为提示词规则。
8. 适用 GitHub / Gitea / 本地 Markdown 的编号来源与父子信号 —— 提示词与测试。
9. AGENTS.md 与 `docs/agents/workflow.md` 更新 —— 文档测试。
10. PR 自动关联在 worktree 操作下仍可用 —— PR #31 的 DSH 会话绑定与 closingIssuesReferences 实测（见 pr-association.txt）。
11. `pnpm check` 通过，构建产物注册验证与 git 场景证据入库 —— 本目录文件。

## 未验证项 / 边界说明

- **真实 DSH 会话中的模型执行**：未在重启/重载后的新会话里以 `autoWorktree: true` 运行新 `flow-impl` 提示词；当前运行中的会话无法热加载本次新构建，且本会话没有 `enter_worktree` 工具。因此“模型实际按提示词生成 slug、父子继承/单独建、冲突时停下、fetch 失败时停下”的模型遵从度未做真实验证。
- **DSH worktree 创建路径**：未在带 `enter_worktree` 工具的真实会话里执行 `enter_worktree({ name, from })` 创建/进入；该路径按 DSH 源码与工具文档核对（name 同时是分支与池内路径、from 解析为本地提交），并写入提示词与测试。
- **配置热重载与插件页配置表单**：未在真实 DSH 设置页/负载器中验证修改 `autoWorktree` 后技能重新注册；按 DSH 插件配置约定使用 zod Standard Schema（已核对 zod 4 schema 实现 Standard Schema），配置变化依赖 DSH 更新流程重新执行插件。
- 子票共用父票与「单独建」的判定、GitHub/Gitea/本地后端票号解析依赖模型按提示词读票；本次未让真实模型跑这些分支。
- 并发多会话共用同一 worktree 的写入冲突不在本次禁止/加锁范围内。
