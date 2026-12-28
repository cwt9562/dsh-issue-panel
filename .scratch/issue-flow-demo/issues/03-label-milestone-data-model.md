# 统一标签与里程碑的数据模型

Status: ready-for-agent
Labels: enhancement, ready-for-agent, architecture
Milestone: v1.9

## 目标

让 GitHub、Gitea 和本地 Markdown 的工单都能用同一个字段表达标签与里程碑，供列表行展示。

## 验收标准

- 统一快照里每条工单都有标签列表和可空的里程碑
- GitHub/Gitea 使用各自 tracker 的真实字段，本地 Markdown 读取可选展示字段
- 缺失或空值时界面不留下空占位
