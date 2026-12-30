/** 窄栏专用的三行行样式：三段都保持单行，标题与标签溢出各自处理。 */
import type { CSSProperties } from 'react'

import {
  ISSUE_CONTENT_STYLE,
  ISSUE_HEADLINE_STYLE,
  ISSUE_ROW_STYLE,
  TREE_TOGGLE_STYLE,
} from './issue-list-styles.ts'

export const ISSUE_ROW_NARROW_STYLE: CSSProperties = {
  ...ISSUE_ROW_STYLE,
  gap: 4,
  padding: '6px 10px 5px',
}

export const ISSUE_TREE_SLOT_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  width: 16,
  flex: '0 0 16px',
}

export const TREE_TOGGLE_NARROW_STYLE: CSSProperties = {
  ...TREE_TOGGLE_STYLE,
  width: 16,
  height: 16,
  margin: '1px 0 0',
}

export const ISSUE_CONTENT_NARROW_STYLE: CSSProperties = {
  ...ISSUE_CONTENT_STYLE,
  display: 'flex',
  flexDirection: 'column',
}

export const ISSUE_HEADLINE_NARROW_STYLE: CSSProperties = {
  ...ISSUE_HEADLINE_STYLE,
  alignItems: 'flex-start',
}

export const ISSUE_TAG_LINE_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flex: '1 1 auto',
  flexWrap: 'nowrap',
  gap: 4,
  minWidth: 0,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
}

export const ISSUE_STATUS_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  marginTop: 3,
  minWidth: 0,
}

export const ISSUE_STATUS_ACTIONS_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  flex: '0 0 auto',
}

export const ISSUE_META_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  marginTop: 3,
  minHeight: 19,
  minWidth: 0,
}
