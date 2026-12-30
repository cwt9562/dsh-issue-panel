/** 工单行的快捷按钮：正面用主推 skill 开新会话，箭头展开聊聊 + 匹配技能。 */
import * as React from 'react'

import { CHAT_ACTION, SKILL_LABELS, type IssueView } from '../protocol/workflow.ts'
import { ACTION_PALETTES, actionCategory } from './action-colors.ts'
import { Icon, skillIcon } from './icons.tsx'
import { M } from './messages.ts'
import { sessionPrompt } from './prompts.ts'
import {
  MENU_DIVIDER_STYLE,
  MENU_ITEM_DISABLED_STYLE,
  MENU_ITEM_LABEL_STYLE,
  MENU_ITEM_STYLE,
  MENU_STYLE,
  QUICK_CARET_STYLE,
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

function quickStylesFor(skill: string): {
  readonly main: React.CSSProperties
  readonly caret: React.CSSProperties
  readonly mainHover: React.CSSProperties
  readonly caretHover: React.CSSProperties
} {
  const palette = ACTION_PALETTES[actionCategory(skill)]
  const base = {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  }
  return {
    main: { ...QUICK_MAIN_STYLE, ...base, color: '#fff' },
    caret: { ...QUICK_CARET_STYLE, ...base, color: '#fff' },
    mainHover: { backgroundColor: palette.hover, borderColor: palette.hover },
    caretHover: { backgroundColor: palette.hover, borderColor: palette.hover },
  }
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
  const { main: mainStyle, caret: caretStyle, mainHover, caretHover } = quickStylesFor(primary)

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
        <Icon name={skillIcon(primary)} size={13} strokeWidth={2} />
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
        <Icon name="chevronDown" size={13} />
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
      <MenuItem item={item} skill={CHAT_ACTION} onPick={onPick} />
      {item.derived.skillOptions.length > 0 ? <div style={MENU_DIVIDER_STYLE} /> : null}
      {item.derived.skillOptions.map((skill) => (
        <MenuItem key={skill} item={item} skill={skill} onPick={onPick} />
      ))}
    </div>
  )
}

function MenuItem(props: {
  readonly item: IssueView
  readonly skill: string
  readonly onPick: (skill: string) => void
}): React.ReactElement {
  const { item, skill, onPick } = props
  const disabled = item.derived.disabledSkills.includes(skill)
  const palette = ACTION_PALETTES[actionCategory(skill)]
  const style: React.CSSProperties = disabled
    ? MENU_ITEM_DISABLED_STYLE
    : { ...MENU_ITEM_STYLE, color: palette.accent }
  const title = disabled
    ? M.quick.disabledSkill
    : skill === CHAT_ACTION
      ? M.quick.chatTitle
      : undefined
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      style={style}
      title={title}
      onClick={() => {
        onPick(skill)
      }}
    >
      <span style={MENU_ITEM_LABEL_STYLE}>
        <Icon name={skillIcon(skill)} size={16} />
        {skillLabel(skill)}
      </span>
      {disabled ? <span>{M.quick.disabledSkill}</span> : null}
    </button>
  )
}

function skillLabel(skill: string): string {
  return skill === CHAT_ACTION ? M.quick.chat : (SKILL_LABELS[skill] ?? skill)
}
