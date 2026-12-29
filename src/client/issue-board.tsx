/** Issue 列表页：紧凑工作区 hero、搜索筛选、四个行动桶与单列树形两行行。 */
import * as React from 'react'

import type { IssueView, WorkflowSnapshot } from '../protocol/workflow.ts'
import { formatTime } from './format.ts'
import { Icon, type IconName } from './icons.tsx'
import {
  ANY_VALUE,
  BUCKET_IDS,
  NONE_VALUE,
  countBuckets,
  filterIssueBase,
  inBucket,
  withAncestors,
  type BucketId,
} from './issue-filters.ts'
import {
  BACKEND_CHIP_STYLE,
  BACKEND_DOT_STYLE,
  CLEAR_FILTERS_BUTTON_STYLE,
  EMPTY_STATE_CLEAR_STYLE,
  EMPTY_STATE_HINT_STYLE,
  EMPTY_STATE_STYLE,
  EMPTY_STATE_TITLE_STYLE,
  FIELD_FOCUS_STYLE,
  FILTER_CHEVRON_STYLE,
  FILTER_FIELD_ACTIVE_STYLE,
  FILTER_FIELD_STYLE,
  FILTER_PAIR_STYLE,
  FILTER_ROW_STYLE,
  FILTER_SELECT_ACTIVE_STYLE,
  FILTER_SELECT_STYLE,
  HERO_ACTIONS_STYLE,
  HERO_META_DOT_STYLE,
  HERO_META_STYLE,
  HERO_TITLE_ROW_STYLE,
  ISSUE_HERO_STYLE,
  ISSUE_TOOLBAR_STYLE,
  LIST_CARD_STYLE,
  REFRESH_BUTTON_DISABLED_STYLE,
  REFRESH_BUTTON_STYLE,
  REGISTER_BUTTON_DISABLED_STYLE,
  REGISTER_BUTTON_STYLE,
  RESULT_COUNT_NUMBER_STYLE,
  RESULT_COUNT_STYLE,
  SEARCH_FIELD_STYLE,
  SEARCH_INPUT_STYLE,
  STATUS_ROW_STYLE,
  WORKSPACE_NAME_STYLE,
} from './issue-list-styles.ts'
import { IssueRow } from './issue-row.tsx'
import {
  STATUS_GROUP_ACTIVE_COUNT_STYLE,
  STATUS_GROUP_BUTTON_ACTIVE_STYLE,
  STATUS_GROUP_BUTTON_STYLE,
  STATUS_GROUP_COUNT_STYLE,
  STATUS_GROUP_STYLE,
} from './issue-status-styles.ts'
import { M } from './messages.ts'
import { registerPrompt } from './prompts.ts'
import { WARNING_BANNER_STYLE } from './styles.ts'
import { buildForest, visibleTreeRows, type TreeRow } from './tree.ts'

export interface IssueBoardProps {
  readonly snapshot: WorkflowSnapshot
  readonly refreshing: boolean
  readonly canStartSession: boolean
  readonly onRefresh: () => void
  readonly onOpen: (key: string) => void
  readonly onStartSession: (prompt: string) => void
}

interface BoardModel {
  readonly search: string
  readonly assignee: string
  readonly milestone: string
  readonly bucket: BucketId
  readonly counts: Readonly<Record<BucketId, number>>
  readonly showClear: boolean
  readonly matchedCount: number
  readonly totalCount: number
  readonly rows: readonly TreeRow[]
  readonly assigneeOptions: readonly string[]
  readonly milestoneOptions: readonly string[]
  readonly setSearch: (value: string) => void
  readonly setAssignee: (value: string) => void
  readonly setMilestone: (value: string) => void
  readonly setBucket: (value: BucketId) => void
  readonly clearFilters: () => void
  readonly toggleCollapsed: (key: string) => void
}

export function IssueBoard(props: IssueBoardProps): React.ReactElement {
  const { snapshot, refreshing, canStartSession, onRefresh, onOpen, onStartSession } = props
  const model = useBoardModel(snapshot)

  return (
    <div>
      <BoardHeader
        snapshot={snapshot}
        refreshing={refreshing}
        canStartSession={canStartSession}
        onRefresh={onRefresh}
        onStartSession={onStartSession}
      />
      {snapshot.warnings.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          {snapshot.warnings.map((warning) => (
            <div key={warning} style={{ ...WARNING_BANNER_STYLE, marginBottom: 0 }}>
              {warning}
            </div>
          ))}
        </div>
      ) : null}
      <BoardFilters model={model} />
      <BoardRows
        rows={model.rows}
        canStartSession={canStartSession}
        onOpen={onOpen}
        onStartSession={onStartSession}
        onToggle={model.toggleCollapsed}
        onClearFilters={model.clearFilters}
      />
    </div>
  )
}

function useBoardModel(snapshot: WorkflowSnapshot): BoardModel {
  const [search, setSearch] = React.useState('')
  const [assignee, setAssignee] = React.useState(ANY_VALUE)
  const [milestone, setMilestone] = React.useState(ANY_VALUE)
  const [bucket, setBucket] = React.useState<BucketId>('open')
  const [collapsed, setCollapsed] = React.useState<ReadonlySet<string>>(() => new Set())

  const base = React.useMemo(
    () => filterIssueBase(snapshot.items, search, assignee, milestone),
    [snapshot.items, search, assignee, milestone],
  )
  const counts = React.useMemo(() => countBuckets(base), [base])
  const matched = React.useMemo(() => base.filter((item) => inBucket(item, bucket)), [base, bucket])
  const treeItems = React.useMemo(
    () => withAncestors(matched, snapshot.items),
    [matched, snapshot.items],
  )
  const rows = React.useMemo(
    () => visibleTreeRows(buildForest(treeItems), collapsed),
    [treeItems, collapsed],
  )
  const assigneeOptions = React.useMemo(() => {
    const set = new Set<string>()
    for (const item of snapshot.items) {
      for (const login of item.assignees) set.add(login)
    }
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [snapshot.items])
  const milestoneOptions = React.useMemo(() => {
    const set = new Set<string>()
    for (const item of snapshot.items) {
      if (typeof item.milestone === 'string' && item.milestone.length > 0) set.add(item.milestone)
    }
    return [...set].sort((left, right) => left.localeCompare(right))
  }, [snapshot.items])

  const clearFilters = React.useCallback((): void => {
    setSearch('')
    setAssignee(ANY_VALUE)
    setMilestone(ANY_VALUE)
    setBucket('open')
  }, [])
  const toggleCollapsed = React.useCallback((key: string): void => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])
  const showClear =
    search.trim().length > 0 ||
    assignee !== ANY_VALUE ||
    milestone !== ANY_VALUE ||
    bucket !== 'open'
  React.useEffect(() => {
    if (!showClear) return
    setCollapsed((current) => expandMatchedAncestors(current, matched, treeItems))
  }, [matched, showClear, treeItems])

  return {
    search,
    assignee,
    milestone,
    bucket,
    counts,
    showClear,
    matchedCount: matched.length,
    totalCount: snapshot.items.length,
    rows,
    assigneeOptions,
    milestoneOptions,
    setSearch,
    setAssignee,
    setMilestone,
    setBucket,
    clearFilters,
    toggleCollapsed,
  }
}

function BoardHeader(props: {
  readonly snapshot: WorkflowSnapshot
  readonly refreshing: boolean
  readonly canStartSession: boolean
  readonly onRefresh: () => void
  readonly onStartSession: (prompt: string) => void
}): React.ReactElement {
  const { snapshot, refreshing, canStartSession, onRefresh, onStartSession } = props
  const backendLabel = M.common.backends[snapshot.backend]
  const workspace = workspaceName(snapshot.workspaceRoot)
  return (
    <section style={ISSUE_HERO_STYLE} aria-label={M.issue.workspaceOverview}>
      <div style={{ flex: '1 1 auto', minWidth: 0 }}>
        <div style={HERO_TITLE_ROW_STYLE}>
          <h1 style={WORKSPACE_NAME_STYLE} title={snapshot.workspaceRoot}>
            {workspace}
          </h1>
          <span style={BACKEND_CHIP_STYLE}>
            <span style={BACKEND_DOT_STYLE} aria-hidden="true" />
            {backendLabel}
          </span>
        </div>
        <div style={HERO_META_STYLE}>
          <span>{M.common.updatedAt(formatTime(snapshot.fetchedAt))}</span>
          <span style={HERO_META_DOT_STYLE} aria-hidden="true" />
          <span>{M.issue.totalCount(snapshot.items.length)}</span>
        </div>
      </div>
      <div style={HERO_ACTIONS_STYLE}>
        <button
          type="button"
          disabled={!canStartSession}
          style={canStartSession ? REGISTER_BUTTON_STYLE : REGISTER_BUTTON_DISABLED_STYLE}
          title={canStartSession ? M.issue.registerHint : M.quick.noSession}
          onClick={() => {
            onStartSession(registerPrompt())
          }}
        >
          <Icon name="plus" size={12} strokeWidth={2} />
          {M.common.register}
        </button>
        <button
          type="button"
          disabled={refreshing}
          style={refreshing ? REFRESH_BUTTON_DISABLED_STYLE : REFRESH_BUTTON_STYLE}
          aria-label={refreshing ? M.common.refreshing : M.common.refresh}
          title={refreshing ? M.common.refreshing : M.common.refresh}
          onClick={onRefresh}
        >
          <Icon name="refresh" size={13} strokeWidth={2} />
          {refreshing ? M.common.refreshing : M.common.refresh}
        </button>
      </div>
    </section>
  )
}

function BoardFilters(props: { readonly model: BoardModel }): React.ReactElement {
  const { model } = props
  const assigneeOptions: readonly SelectOption[] = [
    { value: ANY_VALUE, label: M.issue.allAssignees },
    { value: NONE_VALUE, label: M.issue.unassigned },
    ...model.assigneeOptions.map((login) => ({
      value: login,
      label: M.issue.assignee(login, 0),
    })),
  ]
  const milestoneOptions: readonly SelectOption[] = [
    { value: ANY_VALUE, label: M.issue.allMilestones },
    { value: NONE_VALUE, label: M.issue.noMilestone },
    ...model.milestoneOptions.map((name) => ({ value: name, label: name })),
  ]

  return (
    <div style={ISSUE_TOOLBAR_STYLE}>
      <div style={FILTER_ROW_STYLE} role="search" aria-label={M.issue.filtersLabel}>
        <SearchField
          value={model.search}
          onChange={model.setSearch}
          placeholder={M.issue.searchPlaceholder}
          label={M.issue.searchLabel}
        />
        <div style={FILTER_PAIR_STYLE}>
          <FilterSelect
            icon="user"
            label={M.issue.filterAssignee}
            value={model.assignee}
            options={assigneeOptions}
            onChange={model.setAssignee}
          />
          <FilterSelect
            icon="flag"
            label={M.issue.filterMilestone}
            value={model.milestone}
            options={milestoneOptions}
            onChange={model.setMilestone}
          />
        </div>
        {model.showClear ? (
          <button type="button" style={CLEAR_FILTERS_BUTTON_STYLE} onClick={model.clearFilters}>
            {M.issue.clear}
          </button>
        ) : null}
      </div>
      <div style={STATUS_ROW_STYLE}>
        <StatusFilterGroup model={model} />
        <div
          style={RESULT_COUNT_STYLE}
          role="status"
          aria-label={M.common.resultCount(model.matchedCount, model.totalCount)}
        >
          {M.common.resultPrefix}{' '}
          <span style={RESULT_COUNT_NUMBER_STYLE}>{model.matchedCount}</span> / {model.totalCount}
        </div>
      </div>
    </div>
  )
}

function StatusFilterGroup(props: { readonly model: BoardModel }): React.ReactElement {
  const { model } = props
  return (
    <div style={STATUS_GROUP_STYLE} role="group" aria-label={M.issue.statusGroup}>
      {BUCKET_IDS.map((bucket, index) => {
        const active = model.bucket === bucket
        const label = M.issue.buckets[bucket]
        return (
          <button
            key={bucket}
            type="button"
            style={{
              ...(active ? STATUS_GROUP_BUTTON_ACTIVE_STYLE : STATUS_GROUP_BUTTON_STYLE),
              ...(index === 0 ? { borderLeftWidth: 0 } : {}),
            }}
            aria-pressed={active}
            aria-label={`${label} ${String(model.counts[bucket])}`}
            onClick={() => {
              model.setBucket(bucket)
            }}
          >
            {label}{' '}
            <span style={active ? STATUS_GROUP_ACTIVE_COUNT_STYLE : STATUS_GROUP_COUNT_STYLE}>
              {model.counts[bucket]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface SelectOption {
  readonly value: string
  readonly label: string
}

function SearchField(props: {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly placeholder: string
  readonly label: string
}): React.ReactElement {
  const [focused, setFocused] = React.useState(false)
  return (
    <label style={{ ...SEARCH_FIELD_STYLE, ...(focused ? FIELD_FOCUS_STYLE : {}) }}>
      <Icon name="search" size={13} />
      <input
        type="search"
        style={SEARCH_INPUT_STYLE}
        value={props.value}
        placeholder={props.placeholder}
        aria-label={props.label}
        autoComplete="off"
        onFocus={() => {
          setFocused(true)
        }}
        onBlur={() => {
          setFocused(false)
        }}
        onChange={(event) => {
          props.onChange(event.target.value)
        }}
      />
    </label>
  )
}

function FilterSelect(props: {
  readonly icon: IconName
  readonly label: string
  readonly value: string
  readonly options: readonly SelectOption[]
  readonly onChange: (value: string) => void
}): React.ReactElement {
  const [focused, setFocused] = React.useState(false)
  const active = props.value !== ANY_VALUE
  return (
    <label
      style={{
        ...FILTER_FIELD_STYLE,
        ...(active ? FILTER_FIELD_ACTIVE_STYLE : {}),
        ...(focused ? FIELD_FOCUS_STYLE : {}),
      }}
    >
      <Icon name={props.icon} size={12} />
      <select
        aria-label={props.label}
        style={{
          ...FILTER_SELECT_STYLE,
          ...(active ? FILTER_SELECT_ACTIVE_STYLE : {}),
        }}
        value={props.value}
        onFocus={() => {
          setFocused(true)
        }}
        onBlur={() => {
          setFocused(false)
        }}
        onChange={(event) => {
          props.onChange(event.target.value)
        }}
      >
        {props.options.map((option) => (
          <option key={option.value === ANY_VALUE ? '__all__' : option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={10} style={FILTER_CHEVRON_STYLE} />
    </label>
  )
}

function BoardRows(props: {
  readonly rows: readonly TreeRow[]
  readonly canStartSession: boolean
  readonly onOpen: (key: string) => void
  readonly onStartSession: (prompt: string) => void
  readonly onToggle: (key: string) => void
  readonly onClearFilters: () => void
}): React.ReactElement {
  const { rows, canStartSession, onOpen, onStartSession, onToggle, onClearFilters } = props
  return (
    <div style={LIST_CARD_STYLE}>
      {rows.length === 0 ? (
        <div style={EMPTY_STATE_STYLE}>
          <strong style={EMPTY_STATE_TITLE_STYLE}>{M.issue.empty}</strong>
          <span style={EMPTY_STATE_HINT_STYLE}>{M.issue.emptyHint}</span>
          <button type="button" style={EMPTY_STATE_CLEAR_STYLE} onClick={onClearFilters}>
            {M.issue.clearFilters}
          </button>
        </div>
      ) : (
        rows.map((row, index) => (
          <IssueRow
            key={row.item.key}
            item={row.item}
            depth={row.depth}
            hasChildren={row.childCount > 0}
            expanded={row.expanded}
            first={index === 0}
            last={index === rows.length - 1}
            canStartSession={canStartSession}
            onOpen={onOpen}
            onToggle={onToggle}
            onStartSession={onStartSession}
          />
        ))
      )}
    </div>
  )
}

function workspaceName(root: string): string {
  const trimmed = root.replace(/[\\/]+$/, '')
  const parts = trimmed.split(/[\\/]/)
  const name = parts[parts.length - 1]
  return name !== undefined && name.length > 0 ? name : root
}

/** 筛选时祖先只作上下文；命中票被折叠在祖先下面时自动展开那一层。 */
function expandMatchedAncestors(
  current: ReadonlySet<string>,
  matched: readonly IssueView[],
  treeItems: readonly IssueView[],
): ReadonlySet<string> {
  const matchedKeys = new Set(matched.map((item) => item.key))
  let next: Set<string> | null = null
  for (const item of treeItems) {
    if (matchedKeys.has(item.key) || !current.has(item.key)) continue
    next ??= new Set(current)
    next.delete(item.key)
  }
  return next ?? current
}
