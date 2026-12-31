/** 所有 flow-* 运行时技能共用的“收尾建议块”约定；defineSkill 统一追加到正文末尾。 */
import {
  NEXT_STEPS_LABEL_MAX,
  NEXT_STEPS_LANG,
  NEXT_STEPS_PROMPT_MAX,
  NEXT_STEPS_SUGGESTION_LIMIT,
} from '../../protocol/next-steps.ts'

export const NEXT_STEPS_CONVENTION = `## 下一步建议块（仅阶段收尾时）

当本轮已到达阶段收尾并停下等用户决定（完成本阶段、报告下一步）时，在回复的最后附上唯一一个 \`${NEXT_STEPS_LANG}\` 代码块，输入框上方的建议条会显示它；阶段进行中、中途提问或还在调用工具时不要输出。

格式（代码块内是 JSON）：

\`\`\`${NEXT_STEPS_LANG}
{"suggestions":[{"label":"去定票","prompt":"/flow-to-spec #20「标题」"},{"label":"继续聊聊","prompt":"聊聊 #20「标题」"}]}
\`\`\`

- 2–${String(NEXT_STEPS_SUGGESTION_LIMIT)} 条，第一条是最推荐的下一步；label 是按钮短文案（不超过 ${String(NEXT_STEPS_LABEL_MAX)} 字），prompt 是点击后直接发送的完整消息（含 /flow-* 技能或“聊聊”，以及必要的工单引用与标题，不超过 ${String(NEXT_STEPS_PROMPT_MAX)} 字）。
- prompt 要能直接让下一阶段继续同一张票；没有工单引用时也要给出完整的技能手势。
- 只输出这一个建议块并放在整条回复末尾；正文里正常的下一步文字说明保留。`
