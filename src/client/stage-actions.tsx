/** 工单级的写操作：认领/指派/关票（GitHub）与验收/关票（本地）。 */
import * as React from 'react'

import type { IssueView } from '../protocol/workflow.ts'
import { useActionDialog, type ActionDialogApi } from './action-dialog.tsx'
import { useStageActions, type RunStageAction, type StageActionRunner } from './action-runner.ts'
import { M } from './messages.ts'
import {
  BUTTON_DISABLED_STYLE,
  BUTTON_STYLE,
  PRIMARY_BUTTON_STYLE,
  SECTION_STYLE,
  SECTION_TITLE_STYLE,
  SUBTLE_STYLE,
} from './styles.ts'

export interface StageActionsProps {
  readonly item: IssueView
  readonly run: RunStageAction
}

type Execute = StageActionRunner['execute']

export function StageActions(props: StageActionsProps): React.ReactElement | null {
  const { item, run } = props
  const { busy, execute } = useStageActions(run)
  const dialog = useActionDialog(busy)
  const stage = item.derived.stage
  const local = item.source === 'local'
  const canAccept = local && stage === 'awaiting-acceptance'
  const canClose = stage === 'closing'
  const canClaim = !local && (stage === 'ready' || stage === 'in-progress')
  if (!canAccept && !canClose && !canClaim) return null

  return (
    <div style={SECTION_STYLE}>
      <div style={SECTION_TITLE_STYLE}>{M.detail.actions}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {canClaim ? (
          <>
            <StageActionButton
              label={M.actions.claim}
              busy={busy}
              onClick={() => {
                openClaimDialog(dialog, execute)
              }}
            />
            <StageActionButton
              label={M.actions.assign}
              busy={busy}
              onClick={() => {
                openAssignDialog(dialog, execute)
              }}
            />
          </>
        ) : null}
        {canAccept ? (
          <>
            <StageActionButton
              label={M.actions.accept}
              busy={busy}
              primary
              onClick={() => {
                openLocalAcceptDialog(dialog, execute)
              }}
            />
            <StageActionButton
              label={M.actions.reject}
              busy={busy}
              onClick={() => {
                openLocalRejectDialog(dialog, execute)
              }}
            />
          </>
        ) : null}
        {canClose ? (
          <StageActionButton
            label={M.actions.close}
            busy={busy}
            primary
            onClick={() => {
              openCloseDialog(item.ref, dialog, execute)
            }}
          />
        ) : null}
        {busy ? <span style={SUBTLE_STYLE}>{M.actions.working}</span> : null}
      </div>
      {dialog.element}
    </div>
  )
}

function StageActionButton(props: {
  readonly label: string
  readonly busy: boolean
  readonly primary?: boolean
  readonly onClick: () => void
}): React.ReactElement {
  const style = props.busy
    ? BUTTON_DISABLED_STYLE
    : props.primary === true
      ? PRIMARY_BUTTON_STYLE
      : BUTTON_STYLE
  return (
    <button type="button" disabled={props.busy} style={style} onClick={props.onClick}>
      {props.label}
    </button>
  )
}

function openClaimDialog(dialog: ActionDialogApi, execute: Execute): void {
  dialog.open(
    {
      title: M.actions.claim,
      message: M.actions.confirmClaim,
      confirmLabel: M.actions.claimSubmit,
    },
    () => {
      void execute('claim')
    },
  )
}

function openAssignDialog(dialog: ActionDialogApi, execute: Execute): void {
  dialog.open(
    {
      title: M.actions.assignTitle,
      input: { label: M.actions.loginLabel, required: true },
      confirmLabel: M.actions.assignSubmit,
    },
    (value) => {
      void execute('assign', { login: value })
    },
  )
}

function openCloseDialog(ref: string, dialog: ActionDialogApi, execute: Execute): void {
  dialog.open(
    {
      title: M.actions.close,
      message: M.actions.confirmClose(ref),
      input: { label: M.actions.closeNote },
      confirmLabel: M.actions.closeSubmit,
    },
    (value) => {
      void (value.length > 0 ? execute('close', { body: value }) : execute('close'))
    },
  )
}

function openLocalAcceptDialog(dialog: ActionDialogApi, execute: Execute): void {
  dialog.open(
    {
      title: M.actions.accept,
      message: M.actions.confirmLocalAccept,
      input: { label: M.actions.acceptNote },
      confirmLabel: M.actions.accept,
    },
    (value) => {
      void (value.length > 0 ? execute('accept', { body: value }) : execute('accept'))
    },
  )
}

function openLocalRejectDialog(dialog: ActionDialogApi, execute: Execute): void {
  dialog.open(
    {
      title: M.actions.rejectTitle,
      message: M.actions.confirmLocalReject,
      input: { label: M.actions.rejectReason, required: true, multiline: true },
      confirmLabel: M.actions.rejectSubmit,
    },
    (value) => {
      void execute('reject', { body: value })
    },
  )
}
