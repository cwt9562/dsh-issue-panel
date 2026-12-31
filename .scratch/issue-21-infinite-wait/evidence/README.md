# Issue #21 实现证据

- 分支：`feat/21-infinite-wait`（基于 `origin/main` `062deb9`）。
- 环境：Windows，Node 24.22.3，pnpm 11.22.0，DSH 0.4.1-alpha.1（Desktop）。
- `check.txt` / `check.exit`：`pnpm check` 全量输出，退出码 0；格式、lint、类型、依赖、文件大小与 29 个测试文件 / 256 个测试全部通过。
- `build.txt`：`pnpm build` 输出，生成 `lib/index.js` 与 `lib/client.js`。
- `flow-skills.txt`：用 Node 24 实际加载 `src/host/skills/index.ts`，调用 `registerFlowSkills` 注册出 11 个技能；逐个检查 6 项规则语义，全部 `ok`。同一输出确认 `docs/agents/workflow.md` 与 `flow-setup` 中“生成 workflow.md”的约定均包含规则；构建产物 `lib/index.js` 包含规则标题（esbuild 的 Unicode 转义形式）、`timeout: -1` 与全部 11 个技能名。
- `mutation-checks.txt`：契约测试的变异验证；把规则改成“`pending` 可以继续推进”“未收到真实回答前可以继续执行”“有限 `timeout: 30`”时，测试均 exit 1（1 failed | 2 passed），随后已恢复源码。

## 验收对照

1. 11 个 `flow-*` 技能全部覆盖：规则集中在 `src/host/skills/define.ts` 的 `ASK_WAIT_RULE`，由 `defineSkill` 追加到每个技能正文；`flow-skills.txt` 确认注册的 11 个技能全部通过检查。
2. 阻塞模式与 timed 模式规则：技能正文、`docs/agents/workflow.md` 与 `flow-setup` 均写明 schema 无 `timeout` 参数时正常调用且不传 `timeout`，有 `timeout` 参数时传 `timeout: -1`、不得传有限秒数。
3. 未回答不推进与 `pending`：规则写明未收到用户真实回答前不得执行依赖该回答的下一步；`pending` 不是回答、同意或跳过，收到后停止推进并等待真实回复。
4. 文档与初始化：`docs/agents/workflow.md` 新增 Asking the user 约定；`flow-setup` 的 `docs/agents/workflow.md` 生成清单新增同一规则；原有“不自动重写既有工作区文档”原则未改动。
5. 契约测试：`src/host/skills/flow-skills.test.ts` 3 个测试覆盖 11 个技能正文、`docs/agents/workflow.md` 与 `flow-setup` 的生成段，禁止有限 `timeout: N` 写法，并把 `pending` 绑定到“停止推进并等待真实回复”、把“未收到真实回答前不得继续依赖动作”的否定语义纳入断言；`mutation-checks.txt` 证明三类回归都会让测试失败。
6. 范围：代码只改 `src/host/skills/define.ts`、`src/host/skills/flow-setup.ts`，并新增测试、更新流程文档；未改 DSH 工具/用户预设、非 `flow-*` 技能、面板或状态推导。

## 真实路径与未验证项

- **Legacy 阻塞模式（已实测）**：本次实现会话的 `ask_user_question` 为 DSH legacy 阻塞 schema（没有 `timeout` 参数）。在 `/flow-triage-grill` 与 `/flow-to-spec` 阶段实际发起提问时未传 `timeout`，工具阻塞并等待用户真实回答后才继续（范围回答“所有 flow-* 技能”、复述确认“确认无误”）。该实测验证了 legacy 工具的等待行为；它发生在安装本次新构建之前，不能替代新提示词在全新会话中的模型遵从度实测。
- **Timed 预设（未验证）**：未在真实 timed 预设会话中验证新提示词是否被模型传 `timeout: -1` 以及是否超过默认 120 秒仍等待。原因：当前运行会话是 legacy schema；真实 timed 预设需要用户 profile/预设把 `tool-ask-user` 配置为 `mode: timed` 并用模型会话运行流程技能，而本工单明确不修改用户 profile/预设，实现环境也没有可用的隔离 timed 会话。
- 工具层事实已核对本机 DSH 0.4.1-alpha.1 的 `@deepseek-ai/dsh-tool-ask-user` 源码：默认 legacy schema 无 `timeout` 参数并调用阻塞 `ask()`；timed 模式默认 120 秒，`timeout: -1` 分支调用无限等待的 `ask()`，省略 `timeout` 会得到默认 120 秒的 `askTimed`。timed 路径的模型真实执行仍标记为未验证，验收时可在更新插件后的 timed 预设会话复核。
