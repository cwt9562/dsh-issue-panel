# 键盘可在 Issue 树中上下移动

Status: ready-for-agent
Labels: enhancement, ready-for-agent, accessibility
Milestone: v1.9

## 目标

聚焦 Issue 树后，可以用上下方向键在可见行之间移动，用左右方向键折叠或展开。

## 验收标准

- 折叠的子票不会被键盘焦点选中
- 输入框里的方向键行为不受影响
- 焦点位置在列表重新渲染后保持稳定

## 交付

- 时间：2026-12-28T11:00:00+08:00
- 改动：src/client/issue-board.tsx, src/client/quick-button.tsx
- 证据：README.md, docs/agents/workflow.md
- 谁：阿明

## 验收

- 时间：2026-12-28T11:20:00+08:00
- 结论：通过
- 谁：小美
- 备注：当前交付可以验收，接下来只需要合入并关票
