/** 一张工单在树形列表里的两行行：标题行与元信息行。 */
import * as React from 'react'

import type { IssueView } from '../protocol/workflow.ts'
import { formatFullTime, formatRelativeTime } from './format.ts'
import { Icon } from './icons.tsx'
import { displayRef, isBlockedItem } from './issue-filters.ts'
import {
  ASSIGNEE_STYLE,
  ISSUE_CONTENT_STYLE,
  ISSUE_HEADLINE_RIGHT_STYLE,
  ISSUE_HEADLINE_STYLE,
  ISSUE_META_LEFT_STYLE,
  ISSUE_META_STYLE,
  ISSUE_REF_STYLE,
  ISSUE_ROW_HOVER_BACKGROUND,
  ISSUE_ROW_STYLE,
  ISSUE_TITLE_STYLE,
  MILESTONE_TAG_STYLE,
  MORE_TAG_STYLE,
  PLAIN_TAG_STYLE,
  TREE_TOGGLE_STYLE,
  UPDATED_STYLE,
  UNASSIGNED_STYLE,
  issueStatusTagStyle,
  issueTypeTagStyle,
} from './issue-list-styles.ts'
import { M } from './messages.ts'
import { QuickButton } from './quick-button.tsx'

export interface IssueRowProps {
  readonly item: IssueView
  readonly depth: number
  readonly hasChildren: boolean
  readonly expanded: boolean
  readonly first?: boolean
  readonly last?: boolean
  readonly canStartSession: boolean
  readonly onOpen: (key: string) => void
  readonly onToggle: (key: string) => void
  readonly onStartSession: (prompt: string) => void
}

const STATUS_LABELS: ReadonlySet<string> = new Set([
  'needs-triage',
  'needs-info',
  'ready-for-agent',
  'ready-for-human',
  'wontfix',
])
const TYPE_LABELS: ReadonlySet<string> = new Set(['bug', 'enhancement', 'task'])

const STATUS_TONES: Readonly<Record<string, string>> = {
  'needs-triage': '#64748b',
  'needs-info': '#b45309',
  'ready-for-agent': '#2563eb',
  'ready-for-human': '#0f766e',
  wontfix: '#6b7280',
  blocked: '#c2410c',
}

const TYPE_TONES: Readonly<Record<string, string>> = {
  bug: '#be123c',
  enhancement: '#15803d',
  task: '#4f46e5',
}

interface SplitLabels {
  readonly status: string | null
  readonly types: readonly string[]
  readonly others: readonly string[]
}

function splitLabels(labels: readonly string[]): SplitLabels {
  const status = labels.find((label) => STATUS_LABELS.has(label)) ?? null
  return {
    status,
    types: labels.filter((label) => TYPE_LABELS.has(label)),
    others: labels.filter((label) => !STATUS_LABELS.has(label) && !TYPE_LABELS.has(label)),
  }
}

function useTagOverflow(
  otherTags: readonly string[],
  layoutKey: string,
): { containerRef: React.RefObject<HTMLSpanElement | null>; hiddenCount: number } {
  const [hiddenCount, setHiddenCount] = React.useState(0)
  const containerRef = React.useRef<HTMLSpanElement | null>(null)

  // 标签文案变化时先让全部标签重新参与测量；宽度变化由 ResizeObserver 重算。
  React.useLayoutEffect(() => {
    setHiddenCount(0)
  }, [layoutKey])
  React.useLayoutEffect(() => {
    const container = containerRef.current
    if (container === null) return undefined
    const hidden = Math.min(hiddenCount, otherTags.length)
    if (hidden < otherTags.length && container.scrollWidth > container.clientWidth) {
      setHiddenCount(hidden + 1)
      return undefined
    }
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => {
      const current = containerRef.current
      if (current === null) return
      const overflowing = current.scrollWidth > current.clientWidth
      setHiddenCount((previous) => {
        if (previous > 0) return 0
        return overflowing ? 1 : 0
      })
    })
    observer.observe(container)
    return () => {
      observer.disconnect()
    }
  }, [hiddenCount, otherTags.length, layoutKey])

  return { containerRef, hiddenCount }
}

function TreeToggle(props: {
  readonly expanded: boolean
  readonly onToggle: () => void
}): React.ReactElement {
  return (
    <button
      type="button"
      style={TREE_TOGGLE_STYLE}
      aria-label={M.issue.toggleTree}
      aria-expanded={props.expanded}
      title={M.issue.toggleTree}
      onClick={props.onToggle}
    >
      <Icon
        name="chevronDown"
        size={13}
        style={{
          transform: props.expanded ? 'none' : 'rotate(-90deg)',
          transition: 'transform 0.12s',
        }}
      />
    </button>
  )
}

function AssigneeBadge(props: { readonly logins: readonly string[] }): React.ReactElement {
  const first = props.logins[0]
  const label =
    first === undefined ? M.issue.unassigned : M.issue.assignee(first, props.logins.length - 1)
  return (
    <span
      style={first === undefined ? UNASSIGNED_STYLE : ASSIGNEE_STYLE}
      title={first === undefined ? undefined : M.issue.assigneeList(props.logins)}
    >
      <Icon name="user" size={11} strokeWidth={2} />
      {label}
    </span>
  )
}

function IssueHeadline(props: {
  readonly item: IssueView
  readonly status: string | null
  readonly statusLabel: string | null
  readonly canStartSession: boolean
  readonly onOpen: (key: string) => void
  readonly onStartSession: (prompt: string) => void
}): React.ReactElement {
  const { item, status, statusLabel, canStartSession, onOpen, onStartSession } = props
  const ref = displayRef(item)
  return (
    <div style={ISSUE_HEADLINE_STYLE}>
      <button
        type="button"
        style={ISSUE_REF_STYLE}
        title={M.issue.openRef(ref)}
        onClick={() => {
          onOpen(item.key)
        }}
      >
        {ref}
      </button>
      <button
        type="button"
        style={ISSUE_TITLE_STYLE}
        title={item.title}
        onClick={() => {
          onOpen(item.key)
        }}
      >
        {item.title}
      </button>
      <div style={ISSUE_HEADLINE_RIGHT_STYLE}>
        {status !== null && statusLabel !== null ? (
          <span style={issueStatusTagStyle(STATUS_TONES[status] ?? '#64748b')}>{statusLabel}</span>
        ) : null}
        <QuickButton
          item={item}
          canStartSession={canStartSession}
          onStartSession={onStartSession}
        />
      </div>
    </div>
  )
}

function IssueMetaLine(props: {
  readonly item: IssueView
  readonly labels: SplitLabels
  readonly milestone: string | null
}): React.ReactElement {
  const { item, labels, milestone } = props
  const otherTags = labels.others
  const layoutKey = [
    item.assignees.join('\u0000'),
    labels.types.join('\u0000'),
    milestone ?? '',
    otherTags.join('\u0000'),
  ].join('\u0001')
  const { containerRef, hiddenCount } = useTagOverflow(otherTags, layoutKey)
  const hidden = Math.min(hiddenCount, otherTags.length)
  const visibleOtherTags = otherTags.slice(0, otherTags.length - hidden)
  const hiddenOtherTags = otherTags.slice(otherTags.length - hidden)
  return (
    <div style={ISSUE_META_STYLE}>
      <span ref={containerRef} style={ISSUE_META_LEFT_STYLE}>
        <AssigneeBadge logins={item.assignees} />
        {labels.types.map((type, index) => (
          <span
            key={`type:${type}:${String(index)}`}
            style={issueTypeTagStyle(TYPE_TONES[type] ?? '#64748b')}
          >
            {type}
          </span>
        ))}
        {milestone !== null ? (
          <span style={MILESTONE_TAG_STYLE} title={M.issue.milestone(milestone)}>
            <Icon name="flag" size={10} strokeWidth={2.2} />
            {milestone}
          </span>
        ) : null}
        {visibleOtherTags.map((tag, index) => (
          <span
            key={`other:${tag}:${String(index)}`}
            style={PLAIN_TAG_STYLE}
            title={tag}
            data-other-tag={tag}
          >
            {tag}
          </span>
        ))}
        {hidden > 0 ? (
          <span
            style={MORE_TAG_STYLE}
            title={otherTags.join('、')}
            aria-label={M.issue.hiddenTags(hiddenOtherTags)}
          >
            +{hidden}
          </span>
        ) : null}
      </span>
      <span style={UPDATED_STYLE} title={formatFullTime(item.updatedAt)}>
        {formatRelativeTime(item.updatedAt)}
      </span>
    </div>
  )
}

export function IssueRow(props: IssueRowProps): React.ReactElement {
  const {
    item,
    depth,
    hasChildren,
    expanded,
    first = false,
    last = false,
    canStartSession,
    onOpen,
    onToggle,
    onStartSession,
  } = props
  const [hovered, setHovered] = React.useState(false)
  const labels = splitLabels(item.labels)
  const milestone =
    typeof item.milestone === 'string' && item.milestone.length > 0 ? item.milestone : null
  const blocked = isBlockedItem(item)
  const status = blocked ? 'blocked' : labels.status
  const statusLabel = blocked ? M.issue.blocked : labels.status
  const rowStyle: React.CSSProperties = {
    ...ISSUE_ROW_STYLE,
    paddingLeft: 14 + depth * 18,
    borderBottom: last ? 'none' : ISSUE_ROW_STYLE.borderBottom,
    borderTopLeftRadius: first ? 15 : 0,
    borderTopRightRadius: first ? 15 : 0,
    borderBottomLeftRadius: last ? 15 : 0,
    borderBottomRightRadius: last ? 15 : 0,
    background: hovered ? ISSUE_ROW_HOVER_BACKGROUND : 'transparent',
  }
  return (
    <article
      style={rowStyle}
      onMouseEnter={() => {
        setHovered(true)
      }}
      onMouseLeave={() => {
        setHovered(false)
      }}
    >
      {hasChildren ? (
        <TreeToggle
          expanded={expanded}
          onToggle={() => {
            onToggle(item.key)
          }}
        />
      ) : null}
      <div style={ISSUE_CONTENT_STYLE}>
        <IssueHeadline
          item={item}
          status={status}
          statusLabel={statusLabel}
          canStartSession={canStartSession}
          onOpen={onOpen}
          onStartSession={onStartSession}
        />
        <IssueMetaLine item={item} labels={labels} milestone={milestone} />
      </div>
    </article>
  )
}
