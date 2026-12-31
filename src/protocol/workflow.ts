/**
 * DIP 的共享契约：Host、Client 与适配器都只通过这里的名字和形状通信。
 * 这里不放实现逻辑，也不导入其它目录。
 */

export const PLUGIN_NAME = '@cwt9562/dsh-issue-panel'
export const RPC_PATH = '/api/dsh-issue-panel'
// 页签身份跟着新插件名走；改名前的版本保存的页签不迁移，升级后重新打开一次页签。
export const TAB_ID = 'dsh-issue-panel:task-panel'
export const TAB_KIND = 'dsh-issue-panel'

/** 新流程的技能名。DSH 只接受 kebab-case，界面显示名另放 SKILL_LABELS。 */
export const FLOW = {
  toIssue: 'flow-to-issue',
  triageGrill: 'flow-triage-grill',
  fix: 'flow-fix',
  toSpec: 'flow-to-spec',
  toTickets: 'flow-to-tickets',
  assign: 'flow-assign',
  impl: 'flow-impl',
  verify: 'flow-verify',
  close: 'flow-close',
  setup: 'flow-setup',
  guide: 'flow-guide',
  anything: 'flow-anything',
} as const

export type FlowSkillName = (typeof FLOW)[keyof typeof FLOW]

export const FLOW_SKILL_NAMES: readonly FlowSkillName[] = [
  FLOW.toIssue,
  FLOW.triageGrill,
  FLOW.fix,
  FLOW.toSpec,
  FLOW.toTickets,
  FLOW.assign,
  FLOW.impl,
  FLOW.verify,
  FLOW.close,
  FLOW.setup,
  FLOW.guide,
  FLOW.anything,
]

/** 复用自 Matt 的阶段辅助技能，由用户另装；插件不注册它们。 */
export const HELPER_SKILL_NAMES = [
  'diagnosing-bugs',
  'research',
  'prototype',
  'wayfinder',
  'code-review',
] as const

export const CHAT_ACTION = 'chat'

export const SKILL_LABELS: Readonly<Record<string, string>> = {
  [FLOW.toIssue]: '登记',
  [FLOW.triageGrill]: '分析',
  [FLOW.fix]: '修复',
  [FLOW.toSpec]: '定票',
  [FLOW.toTickets]: '拆票',
  [FLOW.assign]: '指派',
  [FLOW.impl]: '实现',
  [FLOW.verify]: '验收',
  [FLOW.close]: '结票',
  [FLOW.setup]: '初始化',
  [FLOW.guide]: '导航',
  [FLOW.anything]: '总入口',
  'diagnosing-bugs': '诊断',
  research: '调研',
  prototype: '原型',
  wayfinder: '寻路',
  'code-review': '代码评审',
  [CHAT_ACTION]: '聊聊',
}

export type Stage =
  | 'needs-triage'
  | 'needs-info'
  | 'ready'
  | 'in-progress'
  | 'awaiting-acceptance'
  | 'closing'
  | 'umbrella'
  | 'closed'
  | 'abandoned'

export const STAGE_LABELS: Readonly<Record<Stage, string>> = {
  'needs-triage': '待分析',
  'needs-info': '待补充',
  ready: '待实现',
  'in-progress': '实现中',
  'awaiting-acceptance': '待验收',
  closing: '待结票',
  umbrella: '总票',
  closed: '已关闭',
  abandoned: '已废弃',
}

/** 看板和分组视图的顺序。 */
export const STAGE_ORDER: readonly Stage[] = [
  'needs-triage',
  'needs-info',
  'ready',
  'in-progress',
  'awaiting-acceptance',
  'closing',
  'umbrella',
  'closed',
  'abandoned',
]

export type ReviewState = 'approved' | 'changes-requested' | 'commented' | 'dismissed' | 'other'

export interface ReviewInfo {
  readonly login: string
  readonly state: ReviewState
  readonly commitSha: string
  readonly submittedAt: string
}

export interface PullRequestInfo {
  readonly number: number
  readonly title: string
  readonly url: string
  readonly state: 'open' | 'closed' | 'merged'
  readonly isDraft: boolean
  readonly headSha: string
  readonly headRefName: string | null
  readonly baseRefName: string | null
  readonly author: string | null
  readonly mergedAt: string | null
  readonly requestedReviewers: readonly string[]
  readonly reviews: readonly ReviewInfo[]
  readonly closingIssues: readonly number[]
  readonly additions: number
  readonly deletions: number
  readonly changedFiles: number
  readonly checks: string | null
  readonly reviewDecision: string | null
}

export interface LocalRecord {
  readonly kind: 'handoff' | 'acceptance'
  readonly at: string
  readonly changed: readonly string[]
  readonly evidence: readonly string[]
  readonly verdict: 'accepted' | 'rejected' | null
  readonly by: string | null
  readonly note: string | null
}

/** 各后端归一化后的工单。流程阶段不在这里，由 core 推导。 */
export interface WorkItem {
  readonly key: string
  readonly ref: string
  readonly number: number | null
  readonly title: string
  readonly url: string | null
  readonly body: string
  readonly state: 'open' | 'closed'
  readonly labels: readonly string[]
  readonly milestone: string | null
  readonly author: string | null
  readonly assignees: readonly string[]
  readonly parent: string | null
  readonly children: readonly string[]
  readonly blockedCount: number
  readonly createdAt: string | null
  readonly updatedAt: string | null
  readonly closedAt: string | null
  readonly source: 'github' | 'local' | 'gitea'
  readonly localStatus: string | null
  readonly records: readonly LocalRecord[]
  readonly prs: readonly PullRequestInfo[]
}

/** core 推导出来的阶段、建议主技能与可用技能。 */
export interface StageInfo {
  readonly stage: Stage
  /** 当前状态的主推技能；没有合适技能时为 CHAT_ACTION。 */
  readonly primarySkill: string
  /** 下拉里实际可选的 skill（不含 Chat），primary 在其中有值时排在前面。 */
  readonly skillOptions: readonly string[]
  readonly disabledSkills: readonly string[]
  readonly reasons: readonly string[]
  readonly blocked: boolean
  readonly rejected: boolean
}

export interface IssueView extends WorkItem {
  readonly derived: StageInfo
  readonly childClosed: number
  readonly childTotal: number
  /** 由当前后端登录账号（GitHub / Gitea）看，这张票是否在等我处理（粗略判断）。 */
  readonly needsMe: boolean
}

export interface WorkflowSnapshot {
  readonly workspaceRoot: string
  readonly backend: 'github' | 'local' | 'gitea'
  readonly repo: string | null
  readonly viewer: string | null
  readonly items: readonly IssueView[]
  readonly fetchedAt: number
  readonly warnings: readonly string[]
  /** 本次响应是否来自缓存（命中或刷新失败回退），而不是本次实时读取。 */
  readonly fromCache: boolean
}

export interface EnvCheckItem {
  readonly id: string
  readonly label: string
  readonly status: 'pass' | 'fail'
  readonly detail: string
  readonly remedy: string | null
}

export interface EnvCheckReport {
  readonly checks: readonly EnvCheckItem[]
}

export type ActionKind =
  'claim' | 'assign' | 'request-review' | 'accept' | 'reject' | 'merge' | 'close'

export interface SnapshotRequest {
  readonly workspaceRoot: string
  readonly force?: boolean
}

export interface ActionRequest {
  readonly workspaceRoot: string
  readonly itemKey: string
  readonly action: ActionKind
  readonly prNumber?: number
  readonly login?: string
  readonly body?: string
}

export interface RpcErrorBody {
  readonly code: string
  readonly message: string
}

export type RpcResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: RpcErrorBody }

export const RPC_METHODS = {
  snapshot: 'snapshot.get',
  envCheck: 'env.check',
  action: 'action.run',
} as const

/** 插件设置的默认工作流文档位置。 */
export const WORKFLOW_DOC = 'docs/agents/workflow.md'
export const ISSUE_TRACKER_DOC = 'docs/agents/issue-tracker.md'
export const TRIAGE_LABELS_DOC = 'docs/agents/triage-labels.md'
export const DOMAIN_DOC = 'docs/agents/domain.md'
export const SETUP_DOCS = [WORKFLOW_DOC, ISSUE_TRACKER_DOC, TRIAGE_LABELS_DOC, DOMAIN_DOC]
