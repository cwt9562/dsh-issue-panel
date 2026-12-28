/** 环境检查：Host 查后端/文档/技能，Client 补上新会话能力。 */
import * as React from 'react'

import type { EnvCheckItem, EnvCheckReport } from '../protocol/workflow.ts'
import { M } from './messages.ts'
import type { PanelClient } from './rpc.ts'
import {
  BUTTON_STYLE,
  CHECK_ICON_STYLE,
  CHECK_ROW_STYLE,
  COLORS,
  ERROR_BANNER_STYLE,
  HEADER_ROW_STYLE,
  INFO_BANNER_STYLE,
  SUBTLE_STYLE,
} from './styles.ts'

export interface EnvCheckViewProps {
  readonly client: PanelClient
  readonly workspaceRoot: string | undefined
  readonly canStartSession: boolean
}

export function EnvCheckView(props: EnvCheckViewProps): React.ReactElement {
  const { client, workspaceRoot, canStartSession } = props
  const [result, setResult] = React.useState<{
    readonly root: string
    readonly report: EnvCheckReport
  } | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const requestRef = React.useRef(0)
  const report = result !== null && result.root === workspaceRoot ? result.report : null

  const load = React.useCallback(async (): Promise<void> => {
    const seq = ++requestRef.current
    if (workspaceRoot === undefined) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const res = await client.envCheck(workspaceRoot)
    if (seq !== requestRef.current) return
    if (res.ok) setResult({ root: workspaceRoot, report: res.data })
    else setError(res.error.message)
    setLoading(false)
  }, [client, workspaceRoot])

  React.useEffect(() => {
    setResult(null)
    setError(null)
    void load()
    return () => {
      requestRef.current += 1
    }
  }, [load])

  if (workspaceRoot === undefined)
    return <div style={INFO_BANNER_STYLE}>{M.common.noWorkspace}</div>

  const checks = buildChecks(report, canStartSession)
  const passed = checks.filter((check) => check.status === 'pass').length

  return (
    <div>
      <div style={HEADER_ROW_STYLE}>
        <div style={{ fontWeight: 600 }}>{M.env.title}</div>
        <button
          type="button"
          disabled={loading}
          style={loading ? { ...BUTTON_STYLE, opacity: 0.55, cursor: 'default' } : BUTTON_STYLE}
          onClick={() => {
            void load()
          }}
        >
          {loading ? M.env.rechecking : M.env.recheck}
        </button>
      </div>
      {error !== null ? <div style={ERROR_BANNER_STYLE}>{error}</div> : null}
      {report === null ? (
        loading ? (
          <div style={SUBTLE_STYLE}>{M.common.loading}</div>
        ) : (
          <button
            type="button"
            style={BUTTON_STYLE}
            onClick={() => {
              void load()
            }}
          >
            {M.common.retry}
          </button>
        )
      ) : (
        <>
          <div style={SUBTLE_STYLE}>{M.env.summary(passed, checks.length)}</div>
          {checks.map((check) => (
            <CheckRow key={check.id} check={check} />
          ))}
        </>
      )}
    </div>
  )
}

function buildChecks(report: EnvCheckReport | null, canStartSession: boolean): EnvCheckItem[] {
  if (report === null) return []
  const newSession: EnvCheckItem = canStartSession
    ? {
        id: 'new-session',
        label: M.env.newSession,
        status: 'pass',
        detail: M.env.newSessionPass,
        remedy: null,
      }
    : {
        id: 'new-session',
        label: M.env.newSession,
        status: 'fail',
        detail: M.env.newSessionFail,
        remedy: M.env.newSessionRemedy,
      }
  return [...report.checks, newSession]
}

function CheckRow(props: { readonly check: EnvCheckItem }): React.ReactElement {
  const { check } = props
  const passed = check.status === 'pass'
  return (
    <div style={CHECK_ROW_STYLE}>
      <span style={{ ...CHECK_ICON_STYLE, color: passed ? COLORS.success : COLORS.error }}>
        {passed ? '✓' : '✗'}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{check.label}</div>
        <div style={SUBTLE_STYLE}>{check.detail}</div>
        {check.remedy !== null ? (
          <div style={{ ...SUBTLE_STYLE, color: COLORS.warn }}>{check.remedy}</div>
        ) : null}
      </div>
    </div>
  )
}
