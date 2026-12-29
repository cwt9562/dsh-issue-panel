/** 窄栏专用的三行行样式：标题独占一行，标签换行展示，缩进交给固定箭头槽。 */
import type { CSSProperties } from 'react'

import {
  ISSUE_CONTENT_STYLE,
  ISSUE_HEADLINE_STYLE,
  ISSUE_ROW_STYLE,
  ISSUE_TITLE_STYLE,
  TREE_TOGGLE_STYLE,
} from './issue-list-styles.ts'

export const ISSUE_ROW_NARROW_STYLE: CSSProperties = {
  ...ISSUE_ROW_STYLE,
  gap: 4,
  padding: '7px 10px 7px',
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

export const ISSUE_TITLE_NARROW_STYLE: CSSProperties = {
  ...ISSUE_TITLE_STYLE,
  whiteSpace: 'normal',
  overflow: 'visible',
  textOverflow: 'clip',
  overflowWrap: 'anywhere',
}

export const ISSUE_TAG_LINE_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '3px 4px',
  marginTop: 4,
  minWidth: 0,
}

export const ISSUE_FOOTER_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  marginTop: 5,
  minWidth: 0,
}

export const ISSUE_FOOTER_ACTIONS_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  flex: '0 0 auto',
}
