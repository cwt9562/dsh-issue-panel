/** 工单行的快捷按钮：正面用主推 skill 开新会话，箭头展开 Chat + 匹配技能。 */
import * as React from 'react'

import { CHAT_ACTION, SKILL_LABELS, type IssueView } from '../protocol/workflow.ts'
import { Icon, skillIcon } from './icons.tsx'
import { M } from './messages.ts'
import { sessionPrompt } from './prompts.ts'
import {
  MENU_DIVIDER_STYLE,
  MENU_ITEM_DISABLED_STYLE,
  MENU_ITEM_LABEL_STYLE,
  MENU_ITEM_STYLE,
  MENU_STYLE,
  QUICK_CARET_CHAT_HOVER_STYLE,
  QUICK_CARET_CHAT_STYLE,
  QUICK_CARET_HOVER_STYLE,
  QUICK_CARET_STYLE,
  QUICK_MAIN_CHAT_HOVER_STYLE,
  QUICK_MAIN_CHAT_STYLE,
  QUICK_MAIN_HOVER_STYLE,
  QUICK_MAIN_STYLE,
  QUICK_WRAP_STYLE,
} from './styles.ts'

export interface QuickButtonProps {
  readonly item: IssueView
  readonly canStartSession: boolean
  readonly onStartSession: (prompt: string) => void
}

function useMenuDismissal(
  open: boolean,
  rootRef: React.RefObject<HTMLDivElement | null>,
  close: () => void,
): void {
  React.useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: PointerEvent): void => {
      const root = rootRef.current
      const target = event.target
      if (root !== null && target instanceof Node && !root.contains(target)) close()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [close, open, rootRef])
}

function quickButtonStyle(
  base: React.CSSProperties,
  hover: React.CSSProperties,
  hovered: boolean,
  enabled: boolean,
): React.CSSProperties {
  if (!enabled) return { ...base, opacity: 0.55, cursor: 'not-allowed' }
  return hovered ? { ...base, ...hover } : base
}

export function QuickButton(props: QuickButtonProps): React.ReactElement {
  const { item, canStartSession, onStartSession } = props
  const [open, setOpen] = React.useState(false)
  const [hovered, setHovered] = React.useState<'main' | 'caret' | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const close = React.useCallback((): void => {
    setOpen(false)
  }, [])
  useMenuDismissal(open, rootRef, close)

  const primary = item.derived.primarySkill
  const primaryLabel = skillLabel(primary)
  const chatPrimary = primary === CHAT_ACTION
  const mainStyle: React.CSSProperties = chatPrimary ? QUICK_MAIN_CHAT_STYLE : QUICK_MAIN_STYLE
  const caretStyle: React.CSSProperties = chatPrimary ? QUICK_CARET_CHAT_STYLE : QUICK_CARET_STYLE
  const mainHover = chatPrimary ? QUICK_MAIN_CHAT_HOVER_STYLE : QUICK_MAIN_HOVER_STYLE
  const caretHover = chatPrimary ? QUICK_CARET_CHAT_HOVER_STYLE : QUICK_CARET_HOVER_STYLE

  const start = (skill: string): void => {
    if (!canStartSession) return
    setOpen(false)
    onStartSession(sessionPrompt(skill, item))
  }

  return (
    <div ref={rootRef} style={QUICK_WRAP_STYLE}>
      <button
        type="button"
        disabled={!canStartSession}
        style={quickButtonStyle(mainStyle, mainHover, hovered === 'main', canStartSession)}
        title={canStartSession ? M.quick.openWith(primaryLabel) : M.quick.noSession}
        onMouseEnter={() => {
          setHovered('main')
        }}
        onMouseLeave={() => {
          setHovered(null)
        }}
        onClick={() => {
          start(primary)
        }}
      >
        <Icon name={skillIcon(primary)} size={12} strokeWidth={2} />
        {primaryLabel}
      </button>
      <button
        type="button"
        disabled={!canStartSession}
        style={quickButtonStyle(caretStyle, caretHover, hovered === 'caret', canStartSession)}
        title={canStartSession ? M.quick.more : M.quick.noSession}
        aria-label={M.quick.more}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseEnter={() => {
          setHovered('caret')
        }}
        onMouseLeave={() => {
          setHovered(null)
        }}
        onClick={() => {
          setOpen((value) => !value)
        }}
      >
        <Icon name="chevronDown" size={12} />
      </button>
      {open ? <QuickMenu item={item} onPick={start} /> : null}
    </div>
  )
}

function QuickMenu(props: {
  readonly item: IssueView
  readonly onPick: (skill: string) => void
}): React.ReactElement {
  const { item, onPick } = props
  return (
    <div role="menu" style={MENU_STYLE}>
      <button
        type="button"
        role="menuitem"
        style={MENU_ITEM_STYLE}
        title={M.quick.chatTitle}
        onClick={() => {
          onPick(CHAT_ACTION)
        }}
      >
        <span style={MENU_ITEM_LABEL_STYLE}>
          <Icon name={skillIcon(CHAT_ACTION)} size={14} />
          {M.quick.chat}
        </span>
      </button>
      {item.derived.skillOptions.length > 0 ? <div style={MENU_DIVIDER_STYLE} /> : null}
      {item.derived.skillOptions.map((skill) => {
        const disabled = item.derived.disabledSkills.includes(skill)
        return (
          <button
            key={skill}
            type="button"
            role="menuitem"
            disabled={disabled}
            style={disabled ? MENU_ITEM_DISABLED_STYLE : MENU_ITEM_STYLE}
            title={disabled ? M.quick.disabledSkill : undefined}
            onClick={() => {
              onPick(skill)
            }}
          >
            <span style={MENU_ITEM_LABEL_STYLE}>
              <Icon name={skillIcon(skill)} size={14} />
              {skillLabel(skill)}
            </span>
            {disabled ? <span>{M.quick.disabledSkill}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

function skillLabel(skill: string): string {
  return skill === CHAT_ACTION ? M.quick.chat : (SKILL_LABELS[skill] ?? skill)
}
