/** 一张工单在树形列表里的行：宽栏两行，窄栏为标题、标签、操作三段式。 */
import * as React from 'react'

import type { IssueView } from '../protocol/workflow.ts'
import { formatFullTime, formatRelativeTime } from './format.ts'
import { Icon } from './icons.tsx'
import { displayRef, isBlockedItem } from './issue-filters.ts'
import {
  ISSUE_CONTENT_NARROW_STYLE,
  ISSUE_HEADLINE_NARROW_STYLE,
  ISSUE_META_ROW_STYLE,
  ISSUE_ROW_NARROW_STYLE,
  ISSUE_STATUS_ACTIONS_STYLE,
  ISSUE_STATUS_ROW_STYLE,
  ISSUE_TAG_LINE_STYLE,
  ISSUE_TREE_SLOT_STYLE,
  TREE_TOGGLE_NARROW_STYLE,
} from './issue-row-narrow-styles.ts'
import {
  STATUS_TONES,
  TYPE_TONES,
  displayStatusLabel,
  splitLabels,
  type SplitLabels,
} from './issue-row-labels.ts'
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
  ISSUE_ROW_ZEBRA_BACKGROUND,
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
  readonly striped?: boolean
  readonly last?: boolean
  readonly narrow?: boolean
  readonly canStartSession: boolean
  readonly onOpen: (key: string) => void
  readonly onToggle: (key: string) => void
  readonly onStartSession: (prompt: string) => void
}

function useTagOverflow(otherTags: readonly string[]): {
  containerRef: React.RefObject<HTMLSpanElement | null>
  hiddenCount: number
} {
  const [hiddenCount, setHiddenCount] = React.useState(0)
  const [widthVersion, setWidthVersion] = React.useState(0)
  const containerRef = React.useRef<HTMLSpanElement | null>(null)

  // 逐步收起到最后一个能放下的数量；标签变化时由行父组件重新挂载本 hook。
  React.useLayoutEffect(() => {
    const container = containerRef.current
    if (container === null) return
    const hidden = Math.min(hiddenCount, otherTags.length)
    if (hidden < otherTags.length && container.scrollWidth > container.clientWidth) {
      setHiddenCount(hidden + 1)
    }
  }, [hiddenCount, otherTags.length, widthVersion])

  React.useEffect(() => {
    const container = containerRef.current
    if (typeof ResizeObserver === 'undefined') return undefined
    if (container === null) return undefined
    let previousWidth = container.clientWidth
    const observer = new ResizeObserver(() => {
      const width = container.clientWidth
      if (width === previousWidth) return
      previousWidth = width
      setHiddenCount(0)
      setWidthVersion((version) => version + 1)
    })
    observer.observe(container)
    return () => {
      observer.disconnect()
    }
  }, [])

  return { containerRef, hiddenCount }
}

function TreeToggle(props: {
  readonly expanded: boolean
  readonly onToggle: () => void
  readonly narrow: boolean
}): React.ReactElement {
  return (
    <button
      type="button"
      style={props.narrow ? TREE_TOGGLE_NARROW_STYLE : TREE_TOGGLE_STYLE}
      aria-label={M.issue.toggleTree}
      aria-expanded={props.expanded}
      title={M.issue.toggleTree}
      onClick={props.onToggle}
    >
      <Icon
        name="chevronDown"
        size={12}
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
  readonly narrow: boolean
  readonly canStartSession: boolean
  readonly onOpen: (key: string) => void
  readonly onStartSession: (prompt: string) => void
}): React.ReactElement {
  const { item, status, statusLabel, narrow, canStartSession, onOpen, onStartSession } = props
  const ref = displayRef(item)
  return (
    <div style={narrow ? ISSUE_HEADLINE_NARROW_STYLE : ISSUE_HEADLINE_STYLE}>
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
      {narrow ? null : (
        <div style={ISSUE_HEADLINE_RIGHT_STYLE}>
          {status !== null && statusLabel !== null ? (
            <span
              style={issueStatusTagStyle(STATUS_TONES[status.toLowerCase()] ?? '#64748b')}
              title={status}
            >
              {statusLabel}
            </span>
          ) : null}
          <QuickButton
            item={item}
            canStartSession={canStartSession}
            onStartSession={onStartSession}
          />
        </div>
      )}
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
  const { containerRef, hiddenCount } = useTagOverflow(otherTags)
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
            style={issueTypeTagStyle(TYPE_TONES[type.toLowerCase()] ?? '#64748b')}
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

function IssueStatusRow(props: {
  readonly item: IssueView
  readonly status: string | null
  readonly statusLabel: string | null
  readonly canStartSession: boolean
  readonly onStartSession: (prompt: string) => void
}): React.ReactElement {
  const { item, status, statusLabel, canStartSession, onStartSession } = props
  return (
    <div style={ISSUE_STATUS_ROW_STYLE}>
      <AssigneeBadge logins={item.assignees} />
      <span style={ISSUE_STATUS_ACTIONS_STYLE}>
        {status !== null && statusLabel !== null ? (
          <span
            style={issueStatusTagStyle(STATUS_TONES[status.toLowerCase()] ?? '#64748b')}
            title={status}
          >
            {statusLabel}
          </span>
        ) : null}
        <QuickButton
          item={item}
          canStartSession={canStartSession}
          onStartSession={onStartSession}
        />
      </span>
    </div>
  )
}

function IssueMetaRow(props: {
  readonly item: IssueView
  readonly labels: SplitLabels
  readonly milestone: string | null
}): React.ReactElement {
  const { item, labels, milestone } = props
  const otherTags = labels.others
  const { containerRef, hiddenCount } = useTagOverflow(otherTags)
  const hidden = Math.min(hiddenCount, otherTags.length)
  const visibleOtherTags = otherTags.slice(0, otherTags.length - hidden)
  const hiddenOtherTags = otherTags.slice(otherTags.length - hidden)
  return (
    <div style={ISSUE_META_ROW_STYLE}>
      <span ref={containerRef} style={ISSUE_TAG_LINE_STYLE}>
        {labels.types.map((type, index) => (
          <span
            key={`type:${type}:${String(index)}`}
            style={issueTypeTagStyle(TYPE_TONES[type.toLowerCase()] ?? '#64748b')}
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

function IssueLeading(props: {
  readonly narrow: boolean
  readonly depth: number
  readonly hasChildren: boolean
  readonly expanded: boolean
  readonly itemKey: string
  readonly onToggle: (key: string) => void
}): React.ReactElement | null {
  const toggle = props.hasChildren ? (
    <TreeToggle
      narrow={props.narrow}
      expanded={props.expanded}
      onToggle={() => {
        props.onToggle(props.itemKey)
      }}
    />
  ) : null
  if (!props.narrow) return toggle
  if (!props.hasChildren && props.depth === 0) return null
  return <span style={ISSUE_TREE_SLOT_STYLE}>{toggle}</span>
}

function issueRowStyle(input: {
  readonly narrow: boolean
  readonly depth: number
  readonly hasChildren: boolean
  readonly last: boolean
  readonly hovered: boolean
  readonly striped: boolean
}): React.CSSProperties {
  const { narrow, depth, hasChildren, last, hovered, striped } = input
  const paddingLeft = narrow ? (hasChildren || depth > 0 ? 8 + depth * 8 : 10) : 10 + depth * 14
  return {
    ...(narrow ? ISSUE_ROW_NARROW_STYLE : ISSUE_ROW_STYLE),
    padding: narrow
      ? `7px 10px 7px ${String(paddingLeft)}px`
      : `6px 10px 5px ${String(paddingLeft)}px`,
    borderBottom: last ? 'none' : ISSUE_ROW_STYLE.borderBottom,
    background: hovered
      ? ISSUE_ROW_HOVER_BACKGROUND
      : striped
        ? ISSUE_ROW_ZEBRA_BACKGROUND
        : 'transparent',
  }
}

export function IssueRow(props: IssueRowProps): React.ReactElement {
  const {
    item,
    depth,
    hasChildren,
    expanded,
    striped = false,
    last = false,
    narrow = false,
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
  const statusLabel = blocked ? M.issue.blocked : displayStatusLabel(labels.status)
  const metaKey = [
    item.assignees.join('\u0000'),
    labels.types.join('\u0000'),
    milestone ?? '',
    labels.others.join('\u0000'),
  ].join('\u0001')
  const rowStyle = issueRowStyle({ narrow, depth, hasChildren, last, hovered, striped })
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
      <IssueLeading
        narrow={narrow}
        depth={depth}
        hasChildren={hasChildren}
        expanded={expanded}
        itemKey={item.key}
        onToggle={onToggle}
      />
      <div style={narrow ? ISSUE_CONTENT_NARROW_STYLE : ISSUE_CONTENT_STYLE}>
        <IssueHeadline
          item={item}
          status={status}
          statusLabel={statusLabel}
          narrow={narrow}
          canStartSession={canStartSession}
          onOpen={onOpen}
          onStartSession={onStartSession}
        />
        {narrow ? (
          <>
            <IssueStatusRow
              item={item}
              status={status}
              statusLabel={statusLabel}
              canStartSession={canStartSession}
              onStartSession={onStartSession}
            />
            <IssueMetaRow key={metaKey} item={item} labels={labels} milestone={milestone} />
          </>
        ) : (
          <IssueMetaLine key={metaKey} item={item} labels={labels} milestone={milestone} />
        )}
      </div>
    </article>
  )
}
