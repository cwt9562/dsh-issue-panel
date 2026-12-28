/** 本地工单里的交付 / 验收记录。 */
import * as React from 'react'

import type { LocalRecord } from '../protocol/workflow.ts'
import { formatTime } from './format.ts'
import { M } from './messages.ts'
import { COLORS, RECORD_STYLE, SUBTLE_STYLE } from './styles.ts'

export function LocalRecordList(props: {
  readonly records: readonly LocalRecord[]
}): React.ReactElement {
  if (props.records.length === 0) return <div style={SUBTLE_STYLE}>{M.detail.noRecords}</div>
  const records = [...props.records].sort((left, right) => timeOf(left.at) - timeOf(right.at))
  return (
    <>
      {records.map((record, index) => (
        <RecordItem key={`${record.kind}:${record.at}:${String(index)}`} record={record} />
      ))}
    </>
  )
}

function RecordItem(props: { readonly record: LocalRecord }): React.ReactElement {
  const { record } = props
  const label = record.kind === 'handoff' ? M.detail.handoff : M.detail.acceptance
  const verdict =
    record.verdict === 'accepted'
      ? M.detail.accepted
      : record.verdict === 'rejected'
        ? M.detail.rejected
        : null
  const verdictColor = record.verdict === 'accepted' ? COLORS.success : COLORS.error
  return (
    <div style={RECORD_STYLE}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <strong>{label}</strong>
        {verdict !== null ? (
          <span style={{ color: verdictColor, fontWeight: 600 }}>{verdict}</span>
        ) : null}
        <span style={SUBTLE_STYLE}>{formatTime(record.at)}</span>
        {record.by !== null ? <span style={SUBTLE_STYLE}>{record.by}</span> : null}
      </div>
      {record.note !== null ? (
        <div>
          <span style={SUBTLE_STYLE}>{M.detail.note}：</span>
          {record.note}
        </div>
      ) : null}
      {record.changed.length > 0 ? (
        <div>
          <span style={SUBTLE_STYLE}>{M.detail.changed}：</span>
          {record.changed.join('、')}
        </div>
      ) : null}
      {record.evidence.length > 0 ? (
        <div>
          <span style={SUBTLE_STYLE}>{M.detail.evidence}：</span>
          {record.evidence.join('、')}
        </div>
      ) : null}
    </div>
  )
}

function timeOf(value: string): number {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}
