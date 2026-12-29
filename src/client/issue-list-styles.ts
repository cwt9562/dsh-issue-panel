/** Issue 列表的视觉系统：紧凑 hero、筛选工具条、两行工单行与语义标签。 */
import type { CSSProperties } from 'react'

import { COLORS, MONO_FONT } from './styles.ts'

const BLUE = '#2563eb'
const BLUE_DARK = '#1d4ed8'
const BLUE_SOFT = '#eff6ff'
const BLUE_BORDER = '#bfdbfe'
const SURFACE = COLORS.surfaceRaised
const ROW_DIVIDER = '1px solid rgba(148, 163, 184, 0.22)'
const FOCUS_RING = '0 0 0 2px rgba(59, 130, 246, 0.12)'

export const ISSUE_HERO_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 5,
  padding: '8px 10px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 11,
  background: 'var(--dsw-alias-bg-layer-1, #fbfdff)',
}

export const HERO_TITLE_ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'nowrap',
  alignItems: 'center',
  gap: 5,
  minWidth: 0,
}

export const WORKSPACE_NAME_STYLE: CSSProperties = {
  flex: '1 1 auto',
  minWidth: 0,
  margin: 0,
  overflow: 'hidden',
  color: COLORS.text,
  fontSize: 15,
  lineHeight: 1.25,
  fontWeight: 700,
  letterSpacing: '-0.02em',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

export const BACKEND_CHIP_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 3,
  padding: '1px 6px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 999,
  background: SURFACE,
  color: COLORS.secondary,
  fontSize: 10.5,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  flexShrink: 0,
}

export const BACKEND_DOT_STYLE: CSSProperties = {
  width: 5,
  height: 5,
  borderRadius: '50%',
  background: '#0f766e',
  flexShrink: 0,
}

export const HERO_META_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  color: COLORS.secondary,
  fontSize: 11,
  whiteSpace: 'nowrap',
}

export const HERO_FOOTER_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'nowrap',
  gap: 8,
  minWidth: 0,
}

export const HERO_ACTIONS_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  flex: '0 0 auto',
}

export const REGISTER_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 4,
  minHeight: 26,
  padding: '4px 8px',
  border: 0,
  borderRadius: 7,
  background: 'linear-gradient(180deg, #3b82f6, #2563eb)',
  color: '#fff',
  fontSize: 11.5,
  fontWeight: 600,
  lineHeight: 1.2,
  boxShadow: '0 4px 10px -4px rgba(37, 99, 235, 0.55)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
}

export const REGISTER_BUTTON_DISABLED_STYLE: CSSProperties = {
  ...REGISTER_BUTTON_STYLE,
  opacity: 0.5,
  boxShadow: 'none',
  cursor: 'not-allowed',
}

export const REFRESH_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 4,
  minHeight: 26,
  padding: '0 8px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 7,
  background: SURFACE,
  color: COLORS.secondary,
  fontSize: 11.5,
  fontWeight: 500,
  lineHeight: 1.2,
  cursor: 'pointer',
  flexShrink: 0,
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
}

export const REFRESH_BUTTON_DISABLED_STYLE: CSSProperties = {
  ...REFRESH_BUTTON_STYLE,
  opacity: 0.55,
  cursor: 'not-allowed',
}

export const ISSUE_TOOLBAR_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  marginTop: 6,
}

export const FILTER_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  flexWrap: 'wrap',
  gap: 5,
}

/** 两个下拉作为一个整体换行，避免在 300px 右栏里只剩里程碑独占一行。 */
export const FILTER_PAIR_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  flex: '0 0 auto',
  flexWrap: 'nowrap',
  gap: 5,
}

export const SEARCH_FIELD_STYLE: CSSProperties = {
  flex: '1 1 110px',
  minWidth: 110,
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  height: 30,
  padding: '0 8px',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 8,
  background: SURFACE,
  color: COLORS.secondary,
  transition: 'border-color 0.15s, box-shadow 0.15s',
}

export const FIELD_FOCUS_STYLE: CSSProperties = {
  borderColor: '#93c5fd',
  boxShadow: FOCUS_RING,
}

export const SEARCH_INPUT_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: 0,
  border: 0,
  outline: 'none',
  background: 'transparent',
  color: COLORS.text,
  fontSize: 12,
  fontFamily: 'inherit',
}

export const FILTER_FIELD_STYLE: CSSProperties = {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  boxSizing: 'border-box',
  height: 30,
  padding: '0 6px 0 8px',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 8,
  background: SURFACE,
  color: COLORS.secondary,
  flex: '0 0 auto',
  transition: 'border-color 0.15s, box-shadow 0.15s, background 0.15s',
}

export const FILTER_FIELD_ACTIVE_STYLE: CSSProperties = {
  borderColor: BLUE_BORDER,
  background: 'color-mix(in srgb, #2563eb 6%, transparent)',
}

export const FILTER_SELECT_STYLE: CSSProperties = {
  appearance: 'none',
  maxWidth: 60,
  fieldSizing: 'content',
  overflow: 'hidden',
  padding: '0 12px 0 0',
  border: 0,
  outline: 'none',
  background: 'transparent',
  color: COLORS.secondary,
  fontSize: 11.5,
  fontFamily: 'inherit',
  cursor: 'pointer',
  flex: '0 0 auto',
  textOverflow: 'ellipsis',
}

export const FILTER_SELECT_ACTIVE_STYLE: CSSProperties = {
  color: BLUE_DARK,
  fontWeight: 600,
}

export const FILTER_CHEVRON_STYLE: CSSProperties = {
  position: 'absolute',
  right: 5,
  pointerEvents: 'none',
}

export const CLEAR_FILTERS_BUTTON_STYLE: CSSProperties = {
  border: 0,
  background: 'transparent',
  color: COLORS.secondary,
  padding: '0 4px',
  borderRadius: 6,
  fontSize: 11,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
}

export const STATUS_ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 6,
}

export const RESULT_COUNT_STYLE: CSSProperties = {
  marginLeft: 'auto',
  color: COLORS.secondary,
  fontSize: 11,
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
}

export const RESULT_COUNT_NUMBER_STYLE: CSSProperties = {
  color: COLORS.text,
  fontWeight: 600,
}

export const LIST_CARD_STYLE: CSSProperties = {
  marginTop: 6,
  // 快捷菜单会从行尾向下展开，不能裁在卡片边缘里。
  overflow: 'visible',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 12,
  background: SURFACE,
  boxShadow: '0 6px 18px -18px rgba(15, 23, 42, 0.45)',
}

export const ISSUE_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 6,
  boxSizing: 'border-box',
  padding: '6px 10px 5px',
  borderBottom: ROW_DIVIDER,
  minWidth: 0,
  transition: 'background 0.15s',
}

export const ISSUE_ROW_HOVER_BACKGROUND = 'rgba(37, 99, 235, 0.045)'

export const TREE_TOGGLE_STYLE: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  width: 18,
  height: 18,
  margin: '1px 0 0 -2px',
  padding: 0,
  border: 0,
  borderRadius: 5,
  background: 'transparent',
  color: COLORS.secondary,
  flex: '0 0 auto',
  cursor: 'pointer',
}

export const ISSUE_CONTENT_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
}

export const ISSUE_HEADLINE_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  minWidth: 0,
}

export const ISSUE_REF_STYLE: CSSProperties = {
  flex: '0 0 auto',
  padding: '1px 5px',
  border: 0,
  borderRadius: 5,
  background: BLUE_SOFT,
  color: BLUE,
  fontFamily: MONO_FONT,
  fontSize: 11,
  lineHeight: 1.45,
  fontWeight: 600,
  letterSpacing: '-0.02em',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}

export const ISSUE_TITLE_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  padding: 0,
  border: 0,
  background: 'transparent',
  color: COLORS.text,
  textAlign: 'left',
  fontSize: 13,
  fontWeight: 600,
  lineHeight: 1.4,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  fontFamily: 'inherit',
}

export const ISSUE_HEADLINE_RIGHT_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  flex: '0 0 auto',
}

export const ISSUE_META_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  marginTop: 2,
  minWidth: 0,
}

export const ISSUE_META_LEFT_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'nowrap',
  gap: 4,
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  color: COLORS.secondary,
  fontSize: 10.5,
}

export const ASSIGNEE_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  flex: '0 0 auto',
  color: COLORS.secondary,
}

export const UNASSIGNED_STYLE: CSSProperties = {
  ...ASSIGNEE_STYLE,
  color: COLORS.tertiary,
}

function toneBackground(tone: string, percent: number): string {
  return `color-mix(in srgb, ${tone} ${String(percent)}%, transparent)`
}

export function issueStatusTagStyle(tone: string): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '1px 6px',
    border: `1px solid ${toneBackground(tone, 28)}`,
    borderRadius: 999,
    background: toneBackground(tone, 11),
    color: COLORS.text,
    fontSize: 10.5,
    lineHeight: 1.5,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    flex: '0 0 auto',
  }
}

export function issueTypeTagStyle(tone: string): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '0 5px',
    border: `1px solid ${toneBackground(tone, 28)}`,
    borderRadius: 6,
    background: toneBackground(tone, 10),
    color: COLORS.text,
    fontSize: 10,
    lineHeight: 1.55,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    flex: '0 0 auto',
  }
}

export const MILESTONE_TAG_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  padding: '0 5px',
  border: '1px solid #d8c8fb',
  borderRadius: 999,
  background: '#f5f0ff',
  color: '#6d28d9',
  fontSize: 10,
  lineHeight: 1.55,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  flex: '0 0 auto',
}

export const PLAIN_TAG_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '0 4px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 5,
  background: SURFACE,
  color: COLORS.secondary,
  fontSize: 10,
  lineHeight: 1.55,
  whiteSpace: 'nowrap',
  flex: '0 0 auto',
}

export const MORE_TAG_STYLE: CSSProperties = {
  ...PLAIN_TAG_STYLE,
  borderStyle: 'dashed',
  fontWeight: 600,
  cursor: 'default',
}

export const UPDATED_STYLE: CSSProperties = {
  flex: '0 0 auto',
  color: COLORS.tertiary,
  fontSize: 10.5,
  whiteSpace: 'nowrap',
}

export const EMPTY_STATE_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 4,
  padding: '28px 16px',
  color: COLORS.secondary,
  textAlign: 'center',
}

export const EMPTY_STATE_TITLE_STYLE: CSSProperties = {
  color: COLORS.text,
  fontSize: 13,
}

export const EMPTY_STATE_HINT_STYLE: CSSProperties = {
  fontSize: 11.5,
}

export const EMPTY_STATE_CLEAR_STYLE: CSSProperties = {
  marginTop: 2,
  padding: '3px 8px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 7,
  background: SURFACE,
  color: BLUE_DARK,
  fontSize: 11,
  cursor: 'pointer',
  fontFamily: 'inherit',
}
