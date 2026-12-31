/** 状态筛选按钮组：与顶部页签一致的浅色分段控件。 */
import type { CSSProperties } from 'react'

import { COLORS } from './styles.ts'

const TRACK = 'rgba(148, 163, 184, 0.16)'

export const STATUS_GROUP_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  boxSizing: 'border-box',
  width: '100%',
  gap: 2,
  padding: 2,
  borderRadius: 9,
  background: TRACK,
  flex: '1 1 auto',
  minWidth: 0,
}

export const STATUS_GROUP_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
  flex: '1 1 0',
  minWidth: 0,
  gap: 2,
  height: 24,
  padding: '3px 2px 0',
  border: 0,
  borderRadius: 7,
  background: 'transparent',
  color: COLORS.secondary,
  fontSize: 11.5,
  fontWeight: 500,
  lineHeight: 1.4,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
  outlineOffset: -1,
  transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
}

export const STATUS_GROUP_BUTTON_ACTIVE_STYLE: CSSProperties = {
  ...STATUS_GROUP_BUTTON_STYLE,
  background: 'var(--dsw-alias-bg-layer-2, #ffffff)',
  color: COLORS.text,
  fontWeight: 600,
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(148, 163, 184, 0.16)',
}

export const STATUS_GROUP_COUNT_STYLE: CSSProperties = {
  color: COLORS.secondary,
  fontSize: 11.5,
  fontVariantNumeric: 'tabular-nums',
}

export const STATUS_GROUP_ACTIVE_COUNT_STYLE: CSSProperties = {
  ...STATUS_GROUP_COUNT_STYLE,
  color: '#2563eb',
  fontWeight: 600,
}
