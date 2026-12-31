# #16 交付证据

## 自动化检查

- `check.txt`：完整 `pnpm check` 输出，24 个测试文件、218 项测试通过，格式、lint、类型检查、依赖规则和文件大小检查全部通过。`toolchain.txt` 记录本次使用的 Node v24.22.3、npm 11.19.1、pnpm 11.22.0；因为本机 PATH 默认是 Node 22，检查时使用了临时 Node 24 包装器，不改动仓库配置。
- `built-contract.txt`：对构建后的 `lib/index.js` 解码 esbuild 的 Unicode 转义后，确认四段新技能约定都已进入发布产物。
- `../` 下的契约测试：`src/host/skills/skill-contract.test.ts`。

## 一次性本地工作区演练

- `prompt-dry-run.md`：独立子代理读取更新后的 `flow-to-issue` 技能全文，在一次性本地 Markdown 工作区按自定义映射（`bug → type/bug`、`enhancement → type/feature`）执行。
- `dry-run-tickets/`：三张实际生成的票（明确缺陷、明确增强、歧义后用户选缺陷）。
- `dry-run-absences.txt`：用户拒绝选择类型、分诊标签映射缺失两个场景没有生成票的核对结果。

这是提示词行为演练，不是 DSH 运行时对模型的真实端到端测试。

## 未验证

- `headless-isolation.txt`：在隔离 `DSH_HOME` 的 `headless` 配置中已装入本地构建插件，但没有模型 API 凭据，无法进行真实模型会话；该配置没有读取或改动用户凭据。
- 没有在真实 GitHub/Gitea 仓库验证远端标签写入、远端标签缺失和类型写入失败路径；这些当前由技能契约测试在指令层覆盖。
