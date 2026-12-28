/** 本地工单详情页的交付 / 验收记录段。 */
import * as React from 'react'

import type { IssueView } from '../protocol/workflow.ts'
import { LocalRecordList } from './local-record-list.tsx'
import { M } from './messages.ts'
import { SECTION_STYLE, SECTION_TITLE_STYLE } from './styles.ts'

export function IssueDetailRecords(props: { readonly item: IssueView }): React.ReactElement | null {
  if (props.item.source !== 'local') return null
  return (
    <div style={SECTION_STYLE}>
      <div style={SECTION_TITLE_STYLE}>{M.detail.records}</div>
      <LocalRecordList records={props.item.records} />
    </div>
  )
}
