# 验收记录支持填写备注

Status: ready-for-agent
Labels: enhancement, ready-for-agent, ui
Milestone: v1.9

## 目标

在面板里通过/打回一张本地票时，可以留下可选备注，和交付记录一样追加在票文件末尾。

## 验收标准

- 通过时备注可选，打回时必须填写原因
- 备注写入后重新打开票仍然可见
- 新备注不会覆盖之前的交付和验收记录

## 交付

- 时间：2026-12-28T10:00:00+08:00
- 改动：src/client/pr-card.tsx, src/client/stage-actions.tsx
- 证据：docs/local-issues.md, README.md
- 谁：小林
- 备注：可以先看这张票的“待验收”状态
