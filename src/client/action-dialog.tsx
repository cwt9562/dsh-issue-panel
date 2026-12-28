/** 面板内的确认 / 输入对话框：直接写操作不依赖浏览器 prompt/confirm。 */
import * as React from 'react'

import { M } from './messages.ts'
import {
  BUTTON_DISABLED_STYLE,
  BUTTON_STYLE,
  DIALOG_ACTIONS_STYLE,
  DIALOG_FIELD_STYLE,
  DIALOG_INPUT_STYLE,
  DIALOG_MESSAGE_STYLE,
  DIALOG_OVERLAY_STYLE,
  DIALOG_STYLE,
  DIALOG_TEXTAREA_STYLE,
  DIALOG_TITLE_STYLE,
  PRIMARY_BUTTON_STYLE,
} from './styles.ts'

export interface ActionDialogInputSpec {
  readonly label: string
  readonly initialValue?: string
  readonly placeholder?: string
  readonly required?: boolean
  readonly multiline?: boolean
}

export interface ActionDialogSpec {
  readonly title: string
  readonly message?: string
  readonly input?: ActionDialogInputSpec
  readonly confirmLabel: string
}

export interface ActionDialogApi {
  readonly open: (spec: ActionDialogSpec, onConfirm: (value: string) => void) => void
  readonly element: React.ReactElement | null
}

interface DialogRequest {
  readonly spec: ActionDialogSpec
  readonly onConfirm: (value: string) => void
}

export function useActionDialog(busy: boolean): ActionDialogApi {
  const [request, setRequest] = React.useState<DialogRequest | null>(null)
  const open = React.useCallback(
    (spec: ActionDialogSpec, onConfirm: (value: string) => void): void => {
      setRequest({ spec, onConfirm })
    },
    [],
  )
  const cancel = React.useCallback((): void => {
    setRequest(null)
  }, [])
  const confirm = (value: string): void => {
    if (request === null) return
    const accepted = request.onConfirm
    setRequest(null)
    accepted(value)
  }
  return {
    open,
    element:
      request === null ? null : (
        <ActionDialog spec={request.spec} busy={busy} onCancel={cancel} onConfirm={confirm} />
      ),
  }
}

function ActionDialog(props: {
  readonly spec: ActionDialogSpec
  readonly busy: boolean
  readonly onCancel: () => void
  readonly onConfirm: (value: string) => void
}): React.ReactElement {
  const { spec, busy, onCancel, onConfirm } = props
  const initial = spec.input?.initialValue ?? ''
  const [value, setValue] = React.useState(initial)
  React.useEffect(() => {
    setValue(initial)
  }, [initial, spec])
  const invalid = spec.input?.required === true && value.trim().length === 0
  const confirmDisabled = invalid || busy

  return (
    <div
      style={DIALOG_OVERLAY_STYLE}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) {
          event.stopPropagation()
          onCancel()
        }
      }}
    >
      <form
        style={DIALOG_STYLE}
        role="dialog"
        aria-modal="true"
        aria-label={spec.title}
        onSubmit={(event) => {
          event.preventDefault()
          if (!confirmDisabled) onConfirm(value.trim())
        }}
      >
        <div style={DIALOG_TITLE_STYLE}>{spec.title}</div>
        {spec.message !== undefined ? <div style={DIALOG_MESSAGE_STYLE}>{spec.message}</div> : null}
        {spec.input !== undefined ? (
          <DialogInput input={spec.input} value={value} onChange={setValue} />
        ) : null}
        <div style={DIALOG_ACTIONS_STYLE}>
          <button
            type="button"
            autoFocus={spec.input === undefined}
            disabled={busy}
            style={busy ? BUTTON_DISABLED_STYLE : BUTTON_STYLE}
            onClick={onCancel}
          >
            {M.common.cancel}
          </button>
          <button
            type="submit"
            disabled={confirmDisabled}
            style={confirmDisabled ? BUTTON_DISABLED_STYLE : PRIMARY_BUTTON_STYLE}
          >
            {spec.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}

function DialogInput(props: {
  readonly input: ActionDialogInputSpec
  readonly value: string
  readonly onChange: (value: string) => void
}): React.ReactElement {
  const { input, value, onChange } = props
  return (
    <label style={DIALOG_FIELD_STYLE}>
      {input.label}
      {input.multiline === true ? (
        <textarea
          autoFocus
          style={DIALOG_TEXTAREA_STYLE}
          value={value}
          placeholder={input.placeholder}
          onChange={(event) => {
            onChange(event.target.value)
          }}
        />
      ) : (
        <input
          autoFocus
          style={DIALOG_INPUT_STYLE}
          value={value}
          placeholder={input.placeholder}
          onChange={(event) => {
            onChange(event.target.value)
          }}
        />
      )}
    </label>
  )
}
