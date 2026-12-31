# Issue #20 下一步建议实现证据

- 运行环境：Windows，DSH 0.4.1-alpha.1（Electron Node 24.22.3），pnpm 11.22.0，npm 11.19.1。
- `check.txt`：`pnpm check` 全量输出（rebase 到 main 之后、head 3cedd2e）；36 个测试文件、298 个测试通过（含既有发布契约）。
- `host-integration.ts.txt` / `host-integration.txt`：把构建出的 `lib/index.js` 装入真实 Cordis，并挂真实 DSH `dsh-skill` 的 SkillRegistry，接真实协议形状的假 connection / subprocess 与记录型 sessionProjections：
  - 11 个 flow-* 技能由构建产物注册，`flow-to-issue` 正文带上 `dip-next-steps` 约定与 JSON 样例；
  - 插件通过 `sessionProjections.register` 注册 `issuePanelNextSteps`（stateVersion 1，带 `wire.view`）；
  - 折叠 `assistant/message` 收尾块得到 2 条建议；无关事件保持同一状态引用；`user/message` 后视图变为 null。
- `e2e-live.txt` 与 `e2e-strip.png`、`e2e-strip-after-reload.png`、`e2e-after-click.png`：**真实 DSH 端到端实测**（临时 web profile 链到本 worktree 的构建产物，真实浏览器 + 真实模型回复 + 真实 CLI 宿主）：
  - flow 阶段收尾回复中的 `dip-next-steps` 原始块在 Chat 中不可见，输入框上方渲染出建议条（第一条为推荐项）；
  - 点击建议后该 prompt 作为用户消息立即发送（`/flow-to-tickets #20`），建议条随即消失；
  - 草稿非空时建议条隐藏、清空后恢复；× 收起有效且只存本地；刷新页面后建议条仍显示。
- 构建产物检查：`lib/index.js` 与 `lib/client.js` 都包含 `dip-next-steps`、`issuePanelNextSteps`、`conversation.input.dock`、`conversation.chat.markdown.fence` 注册名。
- **未验证/已知限制**：真实端到端在 DSH Web 前端完成，未在 DSH Desktop Electron 壳内重复一次（两者共用同一客户端 bundle 与宿主插件）；多会话切换互不串扰仅有组件/投影逻辑支撑，未在真实 UI 里逐会话点测；Trajectory 视图或日志导出仍会显示原始 `dip-next-steps` 块（规格已列为范围外）。
