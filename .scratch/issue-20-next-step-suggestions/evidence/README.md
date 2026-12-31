# Issue #20 下一步建议实现证据

- 运行环境：Windows，DSH 0.4.1-alpha.1（Electron Node 24.22.3），pnpm 11.22.0，npm 11.19.1。
- `check.txt`：`pnpm check` 全量输出；36 个测试文件、298 个测试通过（含既有发布契约）。
- `host-integration.ts.txt` / `host-integration.txt`：把构建出的 `lib/index.js` 装入真实 Cordis，并挂真实 DSH `dsh-skill` 的 SkillRegistry，接真实协议形状的假 connection / subprocess 与记录型 sessionProjections：
  - 11 个 flow-* 技能由构建产物注册，`flow-to-issue` 正文带上 `dip-next-steps` 约定与 JSON 样例；
  - 插件通过 `sessionProjections.register` 注册 `issuePanelNextSteps`（stateVersion 1，带 `wire.view`）；
  - 折叠 `assistant/message` 收尾块得到 2 条建议；无关事件保持同一状态引用；`user/message` 后视图变为 null。
- 构建产物检查：`lib/index.js` 与 `lib/client.js` 都包含 `dip-next-steps`、`issuePanelNextSteps`、`conversation.input.dock`、`conversation.chat.markdown.fence` 注册名。
- **未验证**：没有在运行中的 DSH Desktop 里做真实截图/点击实测。desktop profile 仍链到主 checkout，加载本 worktree 的新宿主/客户端产物需要重启桌面宿主，为不中断当前会话没有重启。界面交互（建议条显示条件、点击即发送顺序、× 收起、fence 层隐藏）由 `src/client/next-steps-strip.test.tsx` 与 `src/client/index.test.tsx` 在 jsdom 下覆盖；真实 DSH Chat 里 fence 层隐藏后的最终视觉效果未做实机截图验证。
