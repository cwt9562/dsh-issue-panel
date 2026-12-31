/** flow-* 收尾回复后的下一步悬浮行动条：在输入框上方居中展示会话投影里的建议，点一下直接发送。 */
import * as React from 'react'
import type { CSSProperties } from 'react'

import { NEXT_STEPS_PROJECTION_KEY } from '../protocol/next-steps.ts'
import { M } from './messages.ts'
import { COLORS, FONT_FAMILY } from './styles.ts'

export interface NextStepsInputState {
  readonly draft: string
  readonly phase: string
}

export interface NextStepsInputActions {
  setDraft(text: string): void
  submit(): void
}

export type NextStepsUseProjection = (key: string) => unknown

export type NextStepsUseInput = (selector: (state: NextStepsInputState) => unknown) => unknown

export interface NextStepsStripProps {
  readonly useProjection?: NextStepsUseProjection | undefined
  readonly useInput?: NextStepsUseInput | undefined
  readonly inputActions?: NextStepsInputActions | undefined
}

interface Suggestion {
  readonly label: string
  readonly prompt: string
}

interface ResolvedProps {
  readonly useProjection: NextStepsUseProjection
  readonly useInput: NextStepsUseInput
  readonly inputActions: NextStepsInputActions
}

const ACCENT = COLORS.accent
const SURFACE = 'var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-2, #ffffff))'
const ACCENT_BORDER = `color-mix(in srgb, ${ACCENT} 22%, transparent)`
const ACCENT_TINT = `color-mix(in srgb, ${ACCENT} 12%, transparent)`
const ACCENT_SHADOW = `color-mix(in srgb, ${ACCENT} 32%, transparent)`

const STRIP_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  width: '100%',
  boxSizing: 'border-box',
  margin: 0,
  padding: '0 0 10px',
  fontFamily: FONT_FAMILY,
}

const ACTION_BAR_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 9,
  maxWidth: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px 8px 14px',
  border: `1px solid ${ACCENT_BORDER}`,
  borderRadius: 16,
  backgroundColor: SURFACE,
  color: COLORS.text,
  boxShadow: '0 14px 38px rgba(31, 58, 138, 0.18), 0 2px 8px rgba(15, 23, 42, 0.08)',
  backdropFilter: 'blur(12px)',
}

const SPARK_ORB_STYLE: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
  width: 26,
  height: 26,
  borderRadius: 9,
  backgroundColor: ACCENT_TINT,
  color: ACCENT,
  boxShadow: `inset 0 0 0 1px ${ACCENT_BORDER}`,
}

const KICKER_STYLE: CSSProperties = {
  color: COLORS.secondary,
  fontSize: 12.5,
  fontWeight: 600,
  letterSpacing: '0.01em',
  whiteSpace: 'nowrap',
}

const BADGE_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 6px',
  borderRadius: 999,
  backgroundColor: ACCENT_TINT,
  color: ACCENT,
  fontSize: 10.5,
  fontWeight: 600,
  lineHeight: 1.2,
  whiteSpace: 'nowrap',
}

const DIVIDER_STYLE: CSSProperties = {
  flex: 'none',
  width: 1,
  height: 22,
  backgroundColor: COLORS.border,
}

const PRIMARY_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 36,
  maxWidth: '100%',
  minWidth: 0,
  padding: '0 14px 0 15px',
  border: 0,
  borderRadius: 10,
  background: `linear-gradient(180deg, color-mix(in srgb, ${ACCENT} 60%, #1b3a86), color-mix(in srgb, ${ACCENT} 50%, #0b1f5c))`,
  color: '#ffffff',
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  lineHeight: 1,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  boxShadow: `0 3px 10px ${ACCENT_SHADOW}, inset 0 1px 0 rgba(255, 255, 255, 0.22)`,
}

const SECONDARY_BUTTON_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 36,
  maxWidth: '100%',
  minWidth: 0,
  padding: '0 10px',
  border: 0,
  borderRadius: 10,
  fontFamily: 'inherit',
  fontSize: 12.5,
  fontWeight: 500,
  lineHeight: 1,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
}

const LABEL_STYLE: CSSProperties = {
  display: 'block',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}

const DISMISS_STYLE: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
  width: 26,
  height: 26,
  padding: 0,
  border: 0,
  borderRadius: 999,
  fontFamily: 'inherit',
  fontSize: 17,
  lineHeight: 1,
  cursor: 'pointer',
}

const ARROW_STYLE: CSSProperties = { flex: 'none', width: 14, height: 14 }

const ACTION_BAR_STYLESHEET = `
.dip-next-steps-bar { animation: dip-next-steps-rise 0.38s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.dip-next-steps-primary { transition: transform 0.15s ease, filter 0.15s ease; }
.dip-next-steps-primary:hover { transform: translateY(-1px); filter: brightness(1.04); }
.dip-next-steps-primary:active { transform: translateY(0); }
.dip-next-steps-secondary { color: var(--dsw-alias-label-secondary, #57606a); background-color: transparent; transition: background-color 0.15s ease, color 0.15s ease; }
.dip-next-steps-secondary:hover { color: var(--dsw-alias-label-primary, #1f2328); background-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #0969da) 8%, transparent); }
.dip-next-steps-secondary:active { background-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #0969da) 14%, transparent); }
.dip-next-steps-dismiss { color: var(--dsw-alias-label-tertiary, #6e7781); background-color: transparent; transition: background-color 0.15s ease, color 0.15s ease; }
.dip-next-steps-dismiss:hover { color: var(--dsw-alias-label-primary, #1f2328); background-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #0969da) 8%, transparent); }
.dip-next-steps-primary:focus-visible, .dip-next-steps-secondary:focus-visible, .dip-next-steps-dismiss:focus-visible { outline: 2px solid color-mix(in srgb, var(--dsw-alias-state-business-primary, #0969da) 60%, transparent); outline-offset: 2px; }
@keyframes dip-next-steps-rise { from { opacity: 0; transform: translateY(10px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
@media (prefers-reduced-motion: reduce) {
  .dip-next-steps-bar { animation: none; }
  .dip-next-steps-primary, .dip-next-steps-secondary, .dip-next-steps-dismiss { transition: none; }
}
`

function SparkIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4L12 3Z" />
    </svg>
  )
}

function ArrowRightIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={ARROW_STYLE}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function suggestionsOf(view: unknown): readonly Suggestion[] {
  if (!isRecord(view) || !Array.isArray(view.suggestions)) return []
  return view.suggestions.flatMap((item: unknown) => {
    if (!isRecord(item)) return []
    if (typeof item.label !== 'string' || item.label.length === 0) return []
    if (typeof item.prompt !== 'string' || item.prompt.length === 0) return []
    return [{ label: item.label, prompt: item.prompt }]
  })
}

function Strip(props: ResolvedProps): React.ReactElement | null {
  const rawView: unknown = props.useProjection(NEXT_STEPS_PROJECTION_KEY)
  const suggestions = suggestionsOf(rawView)
  const draft = props.useInput((state) => state.draft)
  const phase = props.useInput((state) => state.phase)
  const [dismissed, setDismissed] = React.useState<unknown>(undefined)

  if (suggestions.length === 0 || dismissed === rawView) return null
  if (typeof draft !== 'string' || draft.trim().length > 0) return null
  if (phase !== 'plain') return null

  const send = (prompt: string): void => {
    props.inputActions.setDraft(prompt)
    props.inputActions.submit()
  }

  return (
    <div style={STRIP_STYLE}>
      <style>{ACTION_BAR_STYLESHEET}</style>
      <div
        role="group"
        aria-label={M.nextSteps.title}
        data-layout="floating-action-bar"
        className="dip-next-steps-bar"
        style={ACTION_BAR_STYLE}
      >
        <span aria-hidden="true" style={SPARK_ORB_STYLE}>
          <SparkIcon />
        </span>
        <span style={KICKER_STYLE}>{M.nextSteps.kicker}</span>
        <span style={BADGE_STYLE}>{M.nextSteps.recommended}</span>
        <span aria-hidden="true" style={DIVIDER_STYLE} />
        {suggestions.map((suggestion, index) => {
          const primary = index === 0
          return (
            <button
              key={`${String(index)}-${suggestion.label}`}
              type="button"
              className={primary ? 'dip-next-steps-primary' : 'dip-next-steps-secondary'}
              data-primary={primary ? 'true' : undefined}
              title={suggestion.prompt}
              style={primary ? PRIMARY_BUTTON_STYLE : SECONDARY_BUTTON_STYLE}
              onClick={() => {
                send(suggestion.prompt)
              }}
            >
              <span style={LABEL_STYLE}>{suggestion.label}</span>
              {primary ? <ArrowRightIcon /> : null}
            </button>
          )
        })}
        <button
          type="button"
          aria-label={M.nextSteps.dismiss}
          title={M.nextSteps.dismiss}
          className="dip-next-steps-dismiss"
          style={DISMISS_STYLE}
          onClick={() => {
            setDismissed(rawView)
          }}
        >
          ×
        </button>
      </div>
    </div>
  )
}

/** 作为 conversation.input.dock 条目渲染；标准 props 缺失时什么都不显示。 */
export function NextStepsStrip(props: NextStepsStripProps): React.ReactElement | null {
  const { useProjection, useInput, inputActions } = props
  if (useProjection === undefined || useInput === undefined || inputActions === undefined)
    return null
  return <Strip useProjection={useProjection} useInput={useInput} inputActions={inputActions} />
}
