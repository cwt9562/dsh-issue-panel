/** flow-* 收尾回复后的下一步建议条：在输入框上方展示会话投影里的建议，点一下直接发送。 */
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

const STRIP_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 6,
  width: '100%',
  boxSizing: 'border-box',
  margin: 0,
  padding: '0 0 6px',
  fontFamily: FONT_FAMILY,
}

const CHIP_STYLE: CSSProperties = {
  maxWidth: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  border: `1px solid ${COLORS.border}`,
  borderRadius: 999,
  background: 'transparent',
  color: COLORS.text,
  padding: '3px 10px',
  fontFamily: 'inherit',
  fontSize: 12,
  lineHeight: 1.5,
  cursor: 'pointer',
}

const PRIMARY_CHIP_STYLE: CSSProperties = {
  ...CHIP_STYLE,
  borderColor: COLORS.accent,
  color: COLORS.accent,
  fontWeight: 600,
}

const DISMISS_STYLE: CSSProperties = {
  marginLeft: 'auto',
  border: 0,
  borderRadius: 999,
  background: 'transparent',
  color: COLORS.tertiary,
  padding: '2px 6px',
  fontFamily: 'inherit',
  fontSize: 13,
  lineHeight: 1.4,
  cursor: 'pointer',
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
    <div role="group" aria-label={M.nextSteps.title} style={STRIP_STYLE}>
      {suggestions.map((suggestion, index) => (
        <button
          key={`${String(index)}-${suggestion.label}`}
          type="button"
          data-primary={index === 0 ? 'true' : undefined}
          title={suggestion.prompt}
          style={index === 0 ? PRIMARY_CHIP_STYLE : CHIP_STYLE}
          onClick={() => {
            send(suggestion.prompt)
          }}
        >
          {suggestion.label}
        </button>
      ))}
      <button
        type="button"
        aria-label={M.nextSteps.dismiss}
        title={M.nextSteps.dismiss}
        style={DISMISS_STYLE}
        onClick={() => {
          setDismissed(rawView)
        }}
      >
        ×
      </button>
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
