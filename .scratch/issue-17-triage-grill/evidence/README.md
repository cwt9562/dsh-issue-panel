# #17 实现证据

- 时间：2026-12-31（Asia/Shanghai）
- 环境：Node v24.22.3，pnpm 11.22.0
- 分支：`feat/17-triage-grill-prompt`
- 改动：仅 `src/host/skills/flow-triage-grill.ts` 的提示词

## 做了什么

- 普通需求分支由 `/grill-with-docs` 改为 `/grill-me`，去掉 `grilling` 退回写法。
- `/domain-modeling` 改为仅在本阶段确实需要沉淀稳定术语或决策时单独使用，不随盘问自动加载。
- 新增“盘问规则（对所有分支生效）”：一次只问当前最关键的 1 个问题，必带回答问题所需的事实背景和推荐答案，等用户回答后再问下一个；显式覆盖 `grilling` 的“一轮问完当前所有前沿问题”。
- 保留自主判断：不问微末问题，不问票内正文、评论、相关票或仓库文档里已经定过的问题；无实质待决问题时说明后直接收束，不硬凑问题。
- 明确顺序：用户回答完盘问前不输出完整分析、不写 `## 分析` 评论、不推荐下一步；结束后再输出分析记录并推荐下一步；不额外增加确认轮。其他分支需要用户裁决时同样遵守；纯取证分支取证完成后可直接输出分析。
- 保留原有职责边界与 `needs-info` / `wontfix` 约定。

## 验证

### `pnpm check`（见 [check.txt](check.txt)）

退出码 0：Prettier、lint、typecheck、dependency-cruiser、文件体积检查通过；28 个测试文件、253 个测试通过。

### 运行时注册与构建产物（见 [registration.txt](registration.txt)、[registration-check.ts.txt](registration-check.ts.txt)）

用假 registry 调用真实的 `registerFlowSkills`（`src/host/skills/index.ts`），确认：

- 共注册 11 个 flow 技能，`flow-triage-grill` 在列，`dispose` 释放全部注册，无注册错误；
- 注册的 `flow-triage-grill.content` 满足验收标准 1–6 的每一条（逐项 PASS，见 `registration.txt`）；
- 执行 `pnpm build` 后，`lib/index.js` 包含新提示词（esbuild 以 Unicode 转义输出）且不再包含 `/grill-with-docs`。

复现命令（Node 24）：先 `pnpm build`，把 `registration-check.ts.txt` 复制为 `.tmp/verify-registration.ts`，运行 `node .tmp/verify-registration.ts` 保存输出，然后删除该临时脚本再跑 `pnpm check`（ESLint 会扫描 `.tmp` 下的 `.ts` 文件）。

## 验收标准对照

1. 不再出现 `/grill-with-docs`；普通需求使用 `/grill-me`；`/domain-modeling` 为条件性独立步骤 —— `registration.txt` 第 3–6 项 PASS。
2. 覆盖 `grilling` 的一轮问完前沿；一次一问；每问带事实背景与推荐答案；等回答后再问 —— 第 7–10 项 PASS。
3. 回答前不输出完整分析、不写 `## 分析` 评论、不推荐下一步；结束后再输出；对所有分支生效 —— 第 11–15 项 PASS。
4. 自主过滤微末/已决问题，无实质待决问题可收束 —— 第 16–18 项 PASS。
5. 不额外增加“可以出分析了吗”的确认轮 —— 第 15 项 PASS。
6. 保留原有边界 —— 第 19–20 项 PASS。
7. 仅改 `src/host/skills/flow-triage-grill.ts`；无新增测试文件 —— 见 [diff.txt](diff.txt)。
8. `pnpm check` 通过 + 人工通读最终提示词 —— `check.txt`；`registration.txt` 末尾为注册的完整提示词。

## 未验证

- 真实 DSH 会话中的代理行为（是否稳定只问 1 个问题、是否在用户回答前不写分析）无法离线自动化验证；按规格的测试决策，发布后在实际使用中观察。
- 未在已安装的插件实例里做 DSH 界面端到端实测：本次未发布/重装插件，验证到构建产物与运行时注册函数为止。
