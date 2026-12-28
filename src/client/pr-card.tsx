/** 关联 PR 卡片：评审状态与针对这个 PR 的直接写操作。 */
import * as React from 'react'

import { evaluatePr, type PrVerdict } from '../protocol/pr-review.ts'
import type { IssueView, PullRequestInfo } from '../protocol/workflow.ts'
import { useActionDialog, type ActionDialogApi } from './action-dialog.tsx'
import { useStageActions, type RunStageAction, type StageActionRunner } from './action-runner.ts'
import { formatTime } from './format.ts'
import { M } from './messages.ts'
import {
  BUTTON_DISABLED_STYLE,
  BUTTON_STYLE,
  CHIP_STYLE,
  COLORS,
  LINK_STYLE,
  PRIMARY_BUTTON_STYLE,
  RECORD_STYLE,
  SUBTLE_STYLE,
} from './styles.ts'

export interface PrCardProps {
  readonly item: IssueView
  readonly pr: PullRequestInfo
  readonly run: RunStageAction
}

export function PrCard(props: PrCardProps): React.ReactElement {
  const verdict = evaluatePr(props.pr)
  return (
    <div style={RECORD_STYLE}>
      <PrInfo pr={props.pr} verdict={verdict} />
      <PrActions item={props.item} pr={props.pr} verdict={verdict} run={props.run} />
    </div>
  )
}

function PrInfo(props: {
  readonly pr: PullRequestInfo
  readonly verdict: PrVerdict
}): React.ReactElement {
  const { pr, verdict } = props
  const stateLabel = M.detail.state[pr.state] ?? pr.state
  const verdictLabel = verdict.changesRequested
    ? M.detail.changesRequested
    : verdict.approvedAtHead
      ? M.detail.approvedBy(verdict.approvers)
      : M.detail.awaitingReview
  const verdictColor = verdict.changesRequested
    ? COLORS.error
    : verdict.approvedAtHead
      ? COLORS.success
      : COLORS.secondary
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <a href={pr.url} target="_blank" rel="noreferrer" style={LINK_STYLE}>
          #{String(pr.number)}
        </a>
        <strong>{pr.title}</strong>
        <span style={CHIP_STYLE}>{stateLabel}</span>
        {pr.isDraft ? <span style={CHIP_STYLE}>{M.detail.draft}</span> : null}
      </div>
      <div style={{ ...SUBTLE_STYLE, marginTop: 3 }}>
        {M.detail.prHead(pr.headSha)} ·{' '}
        {M.detail.prStats(pr.additions, pr.deletions, pr.changedFiles)}
      </div>
      <div style={SUBTLE_STYLE}>{M.detail.checks(pr.checks ?? '—')}</div>
      {pr.requestedReviewers.length > 0 ? (
        <div style={SUBTLE_STYLE}>{M.detail.reviewerList(pr.requestedReviewers)}</div>
      ) : null}
      <div style={{ ...SUBTLE_STYLE, color: verdictColor, fontWeight: 600 }}>{verdictLabel}</div>
      {pr.mergedAt !== null ? <div style={SUBTLE_STYLE}>{formatTime(pr.mergedAt)}</div> : null}
    </>
  )
}

type Execute = StageActionRunner['execute']

function PrActions(
  props: PrCardProps & { readonly verdict: PrVerdict },
): React.ReactElement | null {
  const { item, pr, verdict, run } = props
  const { busy, execute } = useStageActions(run)
  const dialog = useActionDialog(busy)
  const awaiting = item.derived.stage === 'awaiting-acceptance'
  const closing = item.derived.stage === 'closing'
  const canReview = awaiting && pr.state === 'open' && !pr.isDraft
  const canMerge = closing && pr.state === 'open' && verdict.approvedAtHead
  if (!canReview && !canMerge) return null

  const style = busy ? BUTTON_DISABLED_STYLE : BUTTON_STYLE
  const primaryStyle = busy ? BUTTON_DISABLED_STYLE : PRIMARY_BUTTON_STYLE
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
      {canReview ? (
        <>
          <button
            type="button"
            disabled={busy}
            style={style}
            onClick={() => {
              openRequestReviewDialog(dialog, execute, pr.number)
            }}
          >
            {M.actions.requestReview}
          </button>
          <button
            type="button"
            disabled={busy}
            style={primaryStyle}
            onClick={() => {
              openAcceptDialog(dialog, execute, pr)
            }}
          >
            {M.actions.accept}
          </button>
          <button
            type="button"
            disabled={busy}
            style={style}
            onClick={() => {
              openRejectDialog(dialog, execute, pr)
            }}
          >
            {M.actions.reject}
          </button>
        </>
      ) : null}
      {canMerge ? (
        <button
          type="button"
          disabled={busy}
          style={primaryStyle}
          onClick={() => {
            openMergeDialog(dialog, execute, pr)
          }}
        >
          {M.actions.merge}
        </button>
      ) : null}
      {busy ? <span style={SUBTLE_STYLE}>{M.actions.working}</span> : null}
      {dialog.element}
    </div>
  )
}

function openRequestReviewDialog(
  dialog: ActionDialogApi,
  execute: Execute,
  prNumber: number,
): void {
  dialog.open(
    {
      title: M.actions.requestReviewTitle,
      input: { label: M.actions.loginLabel, required: true },
      confirmLabel: M.actions.requestReviewSubmit,
    },
    (value) => {
      void execute('request-review', { prNumber, login: value })
    },
  )
}

function openAcceptDialog(dialog: ActionDialogApi, execute: Execute, pr: PullRequestInfo): void {
  dialog.open(
    {
      title: M.actions.accept,
      message: M.actions.confirmAccept(pr.headSha),
      input: { label: M.actions.acceptNote },
      confirmLabel: M.actions.accept,
    },
    (value) => {
      void (value.length > 0
        ? execute('accept', { prNumber: pr.number, body: value })
        : execute('accept', { prNumber: pr.number }))
    },
  )
}

function openRejectDialog(dialog: ActionDialogApi, execute: Execute, pr: PullRequestInfo): void {
  dialog.open(
    {
      title: M.actions.rejectTitle,
      message: M.actions.confirmReject(pr.headSha),
      input: { label: M.actions.rejectReason, required: true, multiline: true },
      confirmLabel: M.actions.rejectSubmit,
    },
    (value) => {
      void execute('reject', { prNumber: pr.number, body: value })
    },
  )
}

function openMergeDialog(dialog: ActionDialogApi, execute: Execute, pr: PullRequestInfo): void {
  dialog.open(
    {
      title: M.actions.merge,
      message: M.actions.confirmMerge(pr.number, pr.headSha),
      confirmLabel: M.actions.mergeSubmit,
    },
    () => {
      void execute('merge', { prNumber: pr.number })
    },
  )
}
