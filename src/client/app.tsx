/** 面板顶层：Issue / PR / Wiki / 帮助 / 环境检查五个页签，Issue 内是看板与工单详情。 */
import * as React from 'react'

import type { ActionRequest, WorkflowSnapshot } from '../protocol/workflow.ts'
import { EnvCheckView } from './env-check-view.tsx'
import { Icon, type IconName } from './icons.tsx'
import type { PrepareAction } from './action-runner.ts'
import { IssueBoard } from './issue-board.tsx'
import { IssueDetail } from './issue-detail.tsx'
import { M } from './messages.ts'
import type { PanelClient } from './rpc.ts'
import type { SessionStore } from './session.ts'
import {
  CONTENT_STYLE,
  ERROR_BANNER_STYLE,
  INFO_BANNER_STYLE,
  PAGE_STYLE,
  SMALL_BUTTON_STYLE,
  SUBTLE_STYLE,
  TOP_TABS_STYLE,
  TOP_TAB_ACTIVE_STYLE,
  TOP_TAB_DISABLED_STYLE,
  TOP_TAB_STYLE,
} from './styles.ts'
import { useIssuePanel } from './use-issue-panel.ts'
import { useListAutoRefresh } from './use-list-auto-refresh.ts'

type TopTab = 'issue' | 'pr' | 'wiki' | 'help' | 'env'

const TOP_TABS: readonly {
  readonly id: TopTab
  readonly label: string
  readonly icon: IconName
  readonly disabled: boolean
  readonly hint: string | null
}[] = [
  { id: 'issue', label: M.tabs.issue, icon: 'issue', disabled: false, hint: null },
  { id: 'pr', label: M.tabs.pr, icon: 'pr', disabled: true, hint: M.common.prSoon },
  { id: 'wiki', label: M.tabs.wiki, icon: 'wiki', disabled: true, hint: M.common.wikiSoon },
  {
    id: 'help',
    label: M.tabs.help,
    icon: 'help',
    disabled: true,
    hint: M.common.helpSoon,
  },
  { id: 'env', label: M.tabs.env, icon: 'shield', disabled: false, hint: null },
]

export interface AppProps {
  readonly client: PanelClient
  readonly starterStore: SessionStore
  readonly workspaceRoot: string | undefined
}

export function App(props: AppProps): React.ReactElement {
  const { client, starterStore, workspaceRoot } = props
  const [tab, setTab] = React.useState<TopTab>('issue')
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null)
  const starter = React.useSyncExternalStore(
    starterStore.subscribe,
    starterStore.get,
    starterStore.get,
  )
  const { snapshot, loading, error, refresh, prepareAction, runAction } = useIssuePanel(
    client,
    workspaceRoot,
  )
  useListAutoRefresh({
    workspaceRoot,
    listVisible: tab === 'issue' && selectedKey === null,
    refresh,
  })

  React.useEffect(() => {
    setSelectedKey(null)
  }, [workspaceRoot])
  React.useEffect(() => {
    if (
      selectedKey !== null &&
      snapshot !== null &&
      !snapshot.items.some((item) => item.key === selectedKey)
    ) {
      setSelectedKey(null)
    }
  }, [selectedKey, snapshot])

  const startSession = React.useCallback(
    (prompt: string): void => {
      starter?.(prompt)
    },
    [starter],
  )

  return (
    <div style={PAGE_STYLE}>
      <TopTabs tab={tab} onSelect={setTab} />
      <div style={CONTENT_STYLE}>
        {tab === 'issue' ? (
          <IssueTab
            workspaceRoot={workspaceRoot}
            snapshot={snapshot}
            selectedKey={selectedKey}
            loading={loading}
            error={error}
            canStartSession={starter !== undefined}
            onSelect={setSelectedKey}
            onRefresh={refresh}
            onStartSession={startSession}
            onAction={runAction}
            onPrepareAction={prepareAction}
          />
        ) : tab === 'env' ? (
          <EnvCheckView
            client={client}
            workspaceRoot={workspaceRoot}
            canStartSession={starter !== undefined}
          />
        ) : null}
      </div>
    </div>
  )
}

function TopTabs(props: {
  readonly tab: TopTab
  readonly onSelect: (tab: TopTab) => void
}): React.ReactElement {
  const { tab, onSelect } = props
  return (
    <div style={TOP_TABS_STYLE} role="tablist">
      {TOP_TABS.map((entry) => {
        const active = tab === entry.id
        const style = entry.disabled
          ? TOP_TAB_DISABLED_STYLE
          : active
            ? TOP_TAB_ACTIVE_STYLE
            : TOP_TAB_STYLE
        return (
          <button
            key={entry.id}
            type="button"
            role="tab"
            disabled={entry.disabled}
            aria-selected={active}
            style={style}
            title={entry.hint ?? undefined}
            onClick={() => {
              onSelect(entry.id)
            }}
          >
            <Icon name={entry.icon} size={13} style={{ transform: 'translateY(-1px)' }} />
            {entry.label}
          </button>
        )
      })}
    </div>
  )
}

interface IssueTabProps {
  readonly workspaceRoot: string | undefined
  readonly snapshot: WorkflowSnapshot | null
  readonly selectedKey: string | null
  readonly loading: boolean
  readonly error: string | null
  readonly canStartSession: boolean
  readonly onSelect: (key: string | null) => void
  readonly onRefresh: () => void
  readonly onStartSession: (prompt: string) => void
  readonly onAction: (request: ActionRequest) => Promise<boolean>
  readonly onPrepareAction: PrepareAction
}

function IssueTab(props: IssueTabProps): React.ReactElement {
  const { workspaceRoot, snapshot, selectedKey, loading, error, canStartSession } = props
  if (workspaceRoot === undefined)
    return <div style={INFO_BANNER_STYLE}>{M.common.noWorkspace}</div>
  const banner = error === null ? null : <div style={ERROR_BANNER_STYLE}>{error}</div>
  if (snapshot === null) {
    return (
      <>
        {banner}
        {loading ? (
          <div style={SUBTLE_STYLE}>{M.common.loading}</div>
        ) : (
          <button type="button" style={SMALL_BUTTON_STYLE} onClick={props.onRefresh}>
            {error === null ? M.common.refresh : M.common.retry}
          </button>
        )}
      </>
    )
  }
  const selected =
    selectedKey === null ? undefined : snapshot.items.find((item) => item.key === selectedKey)
  return (
    <>
      {banner}
      {selected === undefined ? (
        <IssueBoard
          snapshot={snapshot}
          refreshing={loading}
          canStartSession={canStartSession}
          onRefresh={props.onRefresh}
          onOpen={props.onSelect}
          onStartSession={props.onStartSession}
        />
      ) : (
        <IssueDetail
          item={selected}
          snapshot={snapshot}
          canStartSession={canStartSession}
          onStartSession={props.onStartSession}
          onBack={() => {
            props.onSelect(null)
          }}
          onAction={props.onAction}
          prepareAction={props.onPrepareAction}
        />
      )}
    </>
  )
}
