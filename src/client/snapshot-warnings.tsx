/** 快照 warnings 提示区：看板与详情页共用。 */
import * as React from 'react'

import { WARNING_BANNER_STYLE } from './styles.ts'

export function SnapshotWarnings(props: {
  readonly warnings: readonly string[]
}): React.ReactElement | null {
  if (props.warnings.length === 0) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      {props.warnings.map((warning, index) => (
        <div
          key={`${String(index)}:${warning}`}
          style={{ ...WARNING_BANNER_STYLE, marginBottom: 0 }}
        >
          {warning}
        </div>
      ))}
    </div>
  )
}
