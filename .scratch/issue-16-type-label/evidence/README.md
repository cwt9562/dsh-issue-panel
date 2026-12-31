# #16 交付证据

## 自动化检查

- `check.txt`：完整 `pnpm check` 输出，24 个测试文件、218 项测试通过，格式、lint、类型检查、依赖规则和文件大小检查全部通过。`toolchain.txt` 记录 Node v24.22.3、npm 11.19.1、pnpm 11.22.0；本机 PATH 默认是 Node 22，检查时使用了临时 Node 24 路径，不改动仓库配置。
- `built-contract.txt`：对构建后的 `lib/index.js` 解码 esbuild 的 Unicode 转义后，确认四段新技能约定都已进入发布产物。
- `../` 下的契约测试：`src/host/skills/skill-contract.test.ts`；断言领域术语和动作约束，不锁定整句提示词或文档原文。

## 一次性本地工作区演练

- `prompt-dry-run.md`：本地 Markdown 工作区演练（自定义映射、歧义询问、拒绝选择、映射缺失）。
- `dry-run-tickets/`：本地演练实际生成的票。
- `dry-run-absences.txt`：本地拒绝选择类型与映射缺失场景的核对记录。

## 一次性 GitHub / Gitea 工作区演练

- `dry-run-backends.md`：GitHub 与 Gitea 后端工作区演练摘要；使用一次性工作区内的本地 `gh` / `tea` 桩。
- `dry-run-backends/`：仓库外的桩记录复制回来的调用日志（`.calls.txt`）、实际写入的 tracker 文件与无票核对输出。
- 覆盖：明确缺陷/增强的成功建票、缺失远端类型标签、单边界映射（只缺一个角色）和创建命令返回 422 的失败路径。

这些后端是本地桩，不是真实 GitHub/Gitea 服务；因此不验证真实远端 API、认证或权限行为。

## 未验证

- `headless-isolation.txt`：在隔离 `DSH_HOME` 的 `headless` 配置中已装入本地构建插件，但没有模型 API 凭据，无法进行真实模型会话；该配置没有读取或改动用户凭据。
- 没有连接真实 GitHub/Gitea 服务；后端验证由一次性工作区内的本地桩完成。
