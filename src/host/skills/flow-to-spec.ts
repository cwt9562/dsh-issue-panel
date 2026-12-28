import { FLOW } from '../../protocol/workflow.ts'
import { defineSkill } from './define.ts'

export const flowToSpec = defineSkill(
  FLOW.toSpec,
  '定票：先复述确认，再写定版规格与验收标准。',
  `你负责“定票”。读 docs/agents/workflow.md、docs/agents/issue-tracker.md、工单全文和已有分析。

步骤：

1. 先用一小段话复述需求：用户要解决的核心问题、范围与非目标、选定方向、关键验收标准（没定就说明）。明确请用户确认“我理解得对不对”。用户确认前不要改工单或贴 ready-for-*。
2. 若用户指出复述有偏差，停下来回到 /flow-triage-grill，或请用户纠正；不要勉强写规格。
3. 确认后参考 Matt 的 /to-spec 模板写“定版规格”：问题、方案、用户故事、实现决策、测试决策、范围外、补充说明。另加一节“验收标准”，写成能逐条判定的条件。保留原始登记，不要把分析里还没定的选项写成决定。
4. 更新工单正文为规格：GitHub 用 gh issue edit <编号> --body-file <文件>；本地改 .scratch/<feature>/issues/NN-*.md 的正文。保留或指向原始登记。
5. 按可执行性设置一个 Matt 状态标签：AFK agent 能独立完成用 ready-for-agent；需要人来判断或操作时用 ready-for-human；本地设 Status。没有其它状态标签。若这张票有或将有子票，它在插件中会按总票处理。
6. 报告规格已定、验收标准是什么，以及下一步可选 /flow-to-tickets、/flow-assign 或 /flow-impl。不要自动实现。`,
)
