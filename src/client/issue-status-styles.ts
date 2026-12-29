/** 连体的状态筛选按钮组：四个桶共享一个边框和圆角。 */
import type { CSSProperties } from 'react'

import { COLORS } from './styles.ts'

const SURFACE = COLORS.surfaceRaised

export const STATUS_GROUP_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  boxSizing: 'border-box',
  width: '100%',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 8,
  overflow: 'hidden',
  background: SURFACE,
  flex: '1 1 auto',
  minWidth: 0,
}

export const STATUS_GROUP_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flex: '1 1 0',
  minWidth: 0,
  gap: 3,
  minHeight: 25,
  padding: '2px 5px',
  border: 0,
  borderLeftWidth: 1,
  borderLeftStyle: 'solid',
  borderLeftColor: COLORS.border,
  background: 'transparent',
  color: COLORS.secondary,
  fontSize: 11,
  fontWeight: 500,
  lineHeight: 1.4,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
  outlineOffset: -2,
  transition: 'background 0.15s, color 0.15s',
}

export const STATUS_GROUP_BUTTON_ACTIVE_STYLE: CSSProperties = {
  ...STATUS_GROUP_BUTTON_STYLE,
  borderLeftColor: '#172033',
  background: '#172033',
  color: '#fff',
}

export const STATUS_GROUP_COUNT_STYLE: CSSProperties = {
  color: COLORS.secondary,
  fontSize: 10,
  fontVariantNumeric: 'tabular-nums',
}

export const STATUS_GROUP_ACTIVE_COUNT_STYLE: CSSProperties = {
  ...STATUS_GROUP_COUNT_STYLE,
  color: 'rgba(255, 255, 255, 0.64)',
}
