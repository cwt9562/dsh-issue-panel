/** 单票全景：阶段依据、下一步、正文、关系、PR / 本地记录与写操作。 */
import * as React from 'react'

import {
  CHAT_ACTION,
  SKILL_LABELS,
  STAGE_LABELS,
  type ActionRequest,
  type IssueView,
  type WorkflowSnapshot,
} from '../protocol/workflow.ts'
import type { PrepareAction, RunStageAction } from './action-runner.ts'
import { IssueDetailRecords } from './issue-detail-records.tsx'
import { M } from './messages.ts'
import { PrCard } from './pr-card.tsx'
import { QuickButton } from './quick-button.tsx'
import { SnapshotWarnings } from './snapshot-warnings.tsx'
import { StageActions } from './stage-actions.tsx'
import {
  CHIP_STYLE,
  CODE_BLOCK_STYLE,
  COLORS,
  HEADER_ROW_STYLE,
  INFO_BANNER_STYLE,
  LINK_STYLE,
  LIST_RESET_STYLE,
  META_ROW_STYLE,
  SECTION_STYLE,
  SECTION_TITLE_STYLE,
  SMALL_BUTTON_STYLE,
  STAGE_BADGE_STYLE,
  SUBTLE_STYLE,
} from './styles.ts'

export interface IssueDetailProps {
  readonly item: IssueView
  readonly snapshot: WorkflowSnapshot
  readonly canStartSession: boolean
  readonly onStartSession: (prompt: string) => void
  readonly onBack: () => void
  readonly onAction: (request: ActionRequest) => Promise<boolean>
  readonly prepareAction: PrepareAction
}

export function IssueDetail(props: IssueDetailProps): React.ReactElement {
  const { item, snapshot, canStartSession, onStartSession, onBack, onAction, prepareAction } = props
  const byKey = new Map(snapshot.items.map((entry) => [entry.key, entry]))
  const run = React.useCallback<RunStageAction>(
    async (action, extra) =>
      onAction({
        workspaceRoot: snapshot.workspaceRoot,
        itemKey: item.key,
        action,
        ...(extra ?? {}),
      }),
    [snapshot.workspaceRoot, item.key, onAction],
  )

  return (
    <div>
      <DetailHeader
        item={item}
        canStartSession={canStartSession}
        onStartSession={onStartSession}
        onBack={onBack}
        primaryLabel={primaryLabelFor(item.derived.primarySkill)}
      />
      <SnapshotWarnings warnings={snapshot.warnings} />
      <DetailReasons item={item} />
      <DetailBody item={item} />
      <DetailRelations item={item} labelOf={(key) => describeKey(byKey, key)} />
      <StageActions item={item} run={run} prepareAction={prepareAction} />
      <DetailPrs item={item} run={run} prepareAction={prepareAction} />
      <IssueDetailRecords item={item} />
    </div>
  )
}

function DetailHeader(props: {
  readonly item: IssueView
  readonly canStartSession: boolean
  readonly onStartSession: (prompt: string) => void
  readonly onBack: () => void
  readonly primaryLabel: string
}): React.ReactElement {
  const { item, canStartSession, onStartSession, onBack, primaryLabel } = props
  return (
    <>
      <div style={HEADER_ROW_STYLE}>
        <button type="button" style={SMALL_BUTTON_STYLE} onClick={onBack}>
          {`← ${M.detail.back}`}
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={SUBTLE_STYLE}>{item.ref}</span>
          {item.url !== null ? (
            <a href={item.url} target="_blank" rel="noreferrer" style={LINK_STYLE}>
              {M.detail.openIssue}
            </a>
          ) : null}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.4 }}>
          {item.title}
        </div>
        <QuickButton
          item={item}
          canStartSession={canStartSession}
          onStartSession={onStartSession}
        />
      </div>
      <div style={META_ROW_STYLE}>
        <span style={STAGE_BADGE_STYLE}>{STAGE_LABELS[item.derived.stage]}</span>
        {item.derived.blocked ? (
          <span style={{ ...CHIP_STYLE, color: COLORS.warn, borderColor: COLORS.warn }}>
            {M.issue.blocker(item.blockedCount)}
          </span>
        ) : null}
        {item.derived.rejected ? (
          <span style={{ ...CHIP_STYLE, color: COLORS.error, borderColor: COLORS.error }}>
            {M.issue.rejected}
          </span>
        ) : null}
      </div>
      <div style={{ ...INFO_BANNER_STYLE, marginTop: 8 }}>{M.issue.nextHint(primaryLabel)}</div>
    </>
  )
}

function DetailReasons(props: { readonly item: IssueView }): React.ReactElement {
  const reasons = props.item.derived.reasons
  return (
    <div style={SECTION_STYLE}>
      <div style={SECTION_TITLE_STYLE}>{M.detail.why}</div>
      {reasons.length === 0 ? (
        <div style={SUBTLE_STYLE}>{M.detail.none}</div>
      ) : (
        <ul style={LIST_RESET_STYLE}>
          {reasons.map((reason, index) => (
            <li key={`${String(index)}:${reason}`}>· {reason}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DetailBody(props: { readonly item: IssueView }): React.ReactElement {
  const { item } = props
  return (
    <div style={SECTION_STYLE}>
      <div style={SECTION_TITLE_STYLE}>{M.detail.body}</div>
      <div style={CODE_BLOCK_STYLE}>
        {item.body.trim().length > 0 ? item.body : M.detail.emptyBody}
      </div>
    </div>
  )
}

function DetailRelations(props: {
  readonly item: IssueView
  readonly labelOf: (key: string) => string
}): React.ReactElement {
  const { item, labelOf } = props
  return (
    <div style={SECTION_STYLE}>
      <div>
        <span style={SUBTLE_STYLE}>{M.detail.labels}：</span>
        {item.labels.length > 0 ? item.labels.join('、') : M.detail.none}
      </div>
      <div>
        <span style={SUBTLE_STYLE}>{M.detail.assignees}：</span>
        {item.assignees.length > 0
          ? item.assignees.map((login) => `@${login}`).join('、')
          : M.detail.noAssignees}
      </div>
      {item.parent !== null || item.children.length > 0 ? (
        <>
          <div>
            <span style={SUBTLE_STYLE}>{M.detail.parent}：</span>
            {item.parent === null ? M.detail.none : labelOf(item.parent)}
          </div>
          <div>
            <span style={SUBTLE_STYLE}>{M.detail.children}：</span>
            {item.children.length === 0 ? M.detail.none : item.children.map(labelOf).join('、')}
          </div>
        </>
      ) : null}
    </div>
  )
}

function DetailPrs(props: {
  readonly item: IssueView
  readonly run: RunStageAction
  readonly prepareAction: PrepareAction
}): React.ReactElement {
  const { item, run, prepareAction } = props
  return (
    <div style={SECTION_STYLE}>
      <div style={SECTION_TITLE_STYLE}>{M.detail.prs}</div>
      {item.prs.length === 0 ? (
        <div style={SUBTLE_STYLE}>{M.detail.noPrs}</div>
      ) : (
        item.prs.map((pr) => (
          <PrCard key={pr.number} item={item} pr={pr} run={run} prepareAction={prepareAction} />
        ))
      )}
    </div>
  )
}

function primaryLabelFor(skill: string): string {
  return skill === CHAT_ACTION ? M.quick.chat : (SKILL_LABELS[skill] ?? skill)
}

function describeKey(byKey: ReadonlyMap<string, IssueView>, key: string): string {
  const target = byKey.get(key)
  return target === undefined ? key : `${target.ref} ${target.title}`
}
