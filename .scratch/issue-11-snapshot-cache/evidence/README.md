# Issue #11 缓存实现证据

- 运行环境：Windows，DSH 0.4.1-alpha.1（Electron Node 24.22.3），pnpm 11.22.0。
- `check.txt`：`pnpm check` 全量输出；28 个测试文件、253 个测试通过（含发布契约）。本机用 Node 24/npm 11 shim 绕过系统默认 Node 22 的引擎检查。
- `host-integration.ts.txt` / `host-integration.txt`：把构建出的 `lib/index.js` 装入 Cordis，接真实 DSH storage hub/domain（JSON 后端、临时存储根），用假的 gh 子进程验证：首次实时读取、TTL 内二次读取命中缓存且不调用 gh、强制刷新重新读取、宿主实例重建后仍命中持久缓存、重启后强制刷新重新读取。
- `storage-integration.ts.txt` / `storage-integration.txt`：用真实 DSH `storageDomain` 验证跨实例恢复，以及损坏/旧版本记录被备份跳过并重新实时读取。

未在运行中的 DSH 桌面进程内做点击实测（需要重启宿主加载新插件版本）；界面交互由 `src/client/use-issue-panel.test.tsx`、`stage-actions.test.tsx`、`pr-card.test.tsx` 覆盖；真实 GitHub/Gitea 网络读取未在当前会话中重复验证。
