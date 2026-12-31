/** 面板样式常量：颜色走 DSH 主题变量，缺变量时用中性兜底。 */
import type { CSSProperties } from 'react'

export const COLORS = {
  text: 'var(--dsw-alias-label-primary, #1f2328)',
  secondary: 'var(--dsw-alias-label-secondary, #57606a)',
  tertiary: 'var(--dsw-alias-label-tertiary, #6e7781)',
  border: 'var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25))',
  borderStrong: 'var(--dsw-alias-border-l4, rgba(128, 128, 128, 0.4))',
  surface: 'var(--dsw-alias-bg-layer-1, transparent)',
  surfaceRaised: 'var(--dsw-alias-bg-layer-2, Canvas)',
  surfaceActive: 'var(--dsw-alias-interactive-bg-active, rgba(128, 128, 128, 0.18))',
  track: 'rgba(128, 128, 128, 0.12)',
  accent: 'var(--dsw-alias-state-business-primary, #0969da)',
  success: 'var(--dsw-alias-state-success-primary, #1a7f37)',
  warn: 'var(--dsw-alias-state-warn-primary, #9a6700)',
  error: 'var(--dsw-alias-state-error-primary, #cf222e)',
} as const

export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'

export const MONO_FONT =
  'ui-monospace, SFMono-Regular, "Cascadia Code", Consolas, "Liberation Mono", monospace'

export const PAGE_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
  color: COLORS.text,
  fontFamily: FONT_FAMILY,
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
  fontSize: 13,
  lineHeight: 1.5,
}

export const TOP_TABS_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'stretch',
  gap: 2,
  margin: '6px 6px 0',
  padding: 2,
  borderRadius: 10,
  background: 'rgba(148, 163, 184, 0.16)',
  flexShrink: 0,
}

export const TOP_TAB_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flex: '1 1 auto',
  gap: 4,
  minWidth: 0,
  minHeight: 26,
  padding: '3px 4px',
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
  transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
}

export const TOP_TAB_ACTIVE_STYLE: CSSProperties = {
  ...TOP_TAB_STYLE,
  background: 'var(--dsw-alias-bg-layer-2, #ffffff)',
  color: COLORS.text,
  fontWeight: 600,
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(148, 163, 184, 0.18)',
}

export const TOP_TAB_DISABLED_STYLE: CSSProperties = {
  ...TOP_TAB_STYLE,
  cursor: 'default',
  opacity: 0.36,
}

export const CONTENT_STYLE: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  padding: '4px 6px 12px',
}

export const HEADER_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  marginBottom: 6,
}

export const TOOLBAR_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 6,
  marginBottom: 6,
}

export const BUTTON_STYLE: CSSProperties = {
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 6,
  background: 'transparent',
  color: COLORS.text,
  padding: '2px 8px',
  fontSize: 12,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}

export const BUTTON_DISABLED_STYLE: CSSProperties = {
  ...BUTTON_STYLE,
  color: COLORS.tertiary,
  cursor: 'not-allowed',
  opacity: 0.55,
}

export const SMALL_BUTTON_STYLE: CSSProperties = {
  ...BUTTON_STYLE,
  padding: '1px 6px',
  fontSize: 11,
}

export const PRIMARY_BUTTON_STYLE: CSSProperties = {
  ...BUTTON_STYLE,
  borderColor: COLORS.accent,
  color: COLORS.accent,
  fontWeight: 600,
}

export const INPUT_STYLE: CSSProperties = {
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 6,
  background: 'transparent',
  color: COLORS.text,
  padding: '3px 6px',
  fontSize: 12,
  minWidth: 0,
  colorScheme: 'inherit',
}

export const CHIP_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 999,
  padding: '1px 7px',
  fontSize: 11,
  color: COLORS.secondary,
  whiteSpace: 'nowrap',
}

export const CHIP_ACTIVE_STYLE: CSSProperties = {
  ...CHIP_STYLE,
  background: COLORS.surfaceActive,
  color: COLORS.text,
  borderColor: COLORS.borderStrong,
}

export const STAGE_BADGE_STYLE: CSSProperties = {
  ...CHIP_STYLE,
  fontWeight: 600,
  color: COLORS.text,
}

export const BANNER_BASE_STYLE: CSSProperties = {
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: COLORS.border,
  borderRadius: 6,
  padding: '6px 8px',
  marginBottom: 6,
  fontSize: 12,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

export const ERROR_BANNER_STYLE: CSSProperties = {
  ...BANNER_BASE_STYLE,
  borderColor: COLORS.error,
  color: COLORS.error,
}

export const WARNING_BANNER_STYLE: CSSProperties = {
  ...BANNER_BASE_STYLE,
  borderColor: COLORS.warn,
  color: COLORS.warn,
}

export const INFO_BANNER_STYLE: CSSProperties = {
  ...BANNER_BASE_STYLE,
  color: COLORS.secondary,
}

export const STAGE_STRIP_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 4,
  marginBottom: 6,
}

export const ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 6,
  padding: '7px 2px',
  borderBottom: `1px solid ${COLORS.border}`,
  minWidth: 0,
}

export const ROW_MAIN_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
}

export const ROW_HEADLINE_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
  minWidth: 0,
}

export const ISSUE_NUMBER_STYLE: CSSProperties = {
  flexShrink: 0,
  color: COLORS.secondary,
  fontSize: 12,
  fontWeight: 600,
  fontVariantNumeric: 'tabular-nums',
  lineHeight: 1.4,
}

export const TITLE_BUTTON_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  border: 'none',
  background: 'transparent',
  padding: 0,
  textAlign: 'left',
  color: COLORS.text,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  lineHeight: 1.4,
  wordBreak: 'break-word',
}

export const TAG_ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 4,
  marginTop: 3,
}

export const TAG_CHIP_STYLE: CSSProperties = {
  ...CHIP_STYLE,
  maxWidth: '100%',
  fontSize: 10,
  padding: '0 6px',
}

export const MILESTONE_CHIP_STYLE: CSSProperties = {
  ...TAG_CHIP_STYLE,
  color: COLORS.accent,
  borderColor: COLORS.accent,
}

export const META_ROW_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 6,
  color: COLORS.secondary,
  fontSize: 11,
  marginTop: 2,
}

export const GROUP_HEADER_STYLE: CSSProperties = {
  margin: '10px 0 2px',
  fontSize: 12,
  fontWeight: 600,
  color: COLORS.secondary,
}

export const MENU_STYLE: CSSProperties = {
  position: 'absolute',
  right: 0,
  top: 'calc(100% + 4px)',
  zIndex: 20,
  minWidth: 190,
  maxHeight: 320,
  overflow: 'auto',
  padding: 5,
  border: `1px solid ${COLORS.border}`,
  borderRadius: 10,
  background: COLORS.surfaceRaised,
  color: COLORS.text,
  boxShadow: '0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06)',
}

export const MENU_ITEM_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 7,
  width: '100%',
  boxSizing: 'border-box',
  border: 'none',
  borderRadius: 7,
  background: 'transparent',
  color: COLORS.text,
  textAlign: 'left',
  padding: '6px 8px',
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
}

export const MENU_ITEM_DISABLED_STYLE: CSSProperties = {
  ...MENU_ITEM_STYLE,
  color: COLORS.tertiary,
  cursor: 'not-allowed',
}

export const MENU_ITEM_LABEL_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 7,
  flex: 1,
  minWidth: 0,
}

export const MENU_DIVIDER_STYLE: CSSProperties = {
  height: 1,
  background: COLORS.border,
  margin: '3px 0',
}

export const QUICK_WRAP_STYLE: CSSProperties = {
  position: 'relative',
  flexShrink: 0,
  display: 'flex',
}

export const QUICK_MAIN_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  boxSizing: 'border-box',
  gap: 3,
  minHeight: 22,
  padding: '0 0 2px 4px',
  borderWidth: 1,
  borderStyle: 'solid',
  borderRightWidth: 0,
  borderRadius: '8px 0 0 8px',
  fontSize: 12,
  fontWeight: 600,
  lineHeight: 1.35,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  fontFamily: 'inherit',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.12)',
}

export const QUICK_CARET_STYLE: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  boxSizing: 'border-box',
  width: 18,
  padding: '0 0 2px',
  borderWidth: 1,
  borderStyle: 'solid',
  borderRadius: '0 8px 8px 0',
  cursor: 'pointer',
  fontFamily: 'inherit',
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.12)',
}

export const SECTION_STYLE: CSSProperties = {
  marginTop: 12,
}

export const SECTION_TITLE_STYLE: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: COLORS.secondary,
  marginBottom: 4,
}

export const CODE_BLOCK_STYLE: CSSProperties = {
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  background: COLORS.track,
  borderRadius: 6,
  padding: '6px 8px',
  fontSize: 12,
  fontFamily: MONO_FONT,
  maxHeight: 300,
  overflow: 'auto',
}

export const CHECK_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
  padding: '7px 0',
  borderBottom: `1px solid ${COLORS.border}`,
}

export const CHECK_ICON_STYLE: CSSProperties = {
  width: 16,
  flexShrink: 0,
  fontWeight: 700,
}

export const RECORD_STYLE: CSSProperties = {
  border: `1px solid ${COLORS.border}`,
  borderRadius: 6,
  padding: '6px 8px',
  marginBottom: 6,
  fontSize: 12,
}

export const LINK_STYLE: CSSProperties = {
  color: COLORS.accent,
  textDecoration: 'none',
  wordBreak: 'break-all',
}

export const SUBTLE_STYLE: CSSProperties = {
  color: COLORS.secondary,
  fontSize: 12,
}

export const LIST_RESET_STYLE: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: 0,
}

export const DIALOG_OVERLAY_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
  background: 'rgba(0, 0, 0, 0.35)',
}

export const DIALOG_STYLE: CSSProperties = {
  width: 420,
  maxWidth: '100%',
  maxHeight: '80%',
  overflow: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: 14,
  borderRadius: 10,
  border: `1px solid ${COLORS.borderStrong}`,
  background: COLORS.surfaceRaised,
  color: COLORS.text,
  fontSize: 13,
  lineHeight: 1.5,
  boxShadow: '0 8px 30px rgba(0, 0, 0, 0.28)',
}

export const DIALOG_TITLE_STYLE: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  wordBreak: 'break-word',
}

export const DIALOG_MESSAGE_STYLE: CSSProperties = {
  color: COLORS.secondary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

export const DIALOG_FIELD_STYLE: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  color: COLORS.secondary,
  fontSize: 12,
}

export const DIALOG_INPUT_STYLE: CSSProperties = {
  ...INPUT_STYLE,
  width: '100%',
  boxSizing: 'border-box',
}

export const DIALOG_TEXTAREA_STYLE: CSSProperties = {
  ...DIALOG_INPUT_STYLE,
  minHeight: 72,
  resize: 'vertical',
  fontFamily: 'inherit',
}

export const DIALOG_ACTIONS_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  marginTop: 4,
}
