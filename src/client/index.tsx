/** DIP 的客户端入口：注册右侧页签，并通过 uiWorkspace 只预填新会话、不自动发送。 */
import * as React from 'react'

import { NEXT_STEPS_LANG } from '../protocol/next-steps.ts'
import { PLUGIN_NAME, TAB_ID, TAB_KIND } from '../protocol/workflow.ts'
import { App } from './app.tsx'
import { HideNextStepsFence } from './next-steps-fence.tsx'
import { NextStepsStrip } from './next-steps-strip.tsx'
import { M } from './messages.ts'
import { createPanelClient } from './rpc.ts'
import { createSessionStore, type StartSession } from './session.ts'

interface ClientContextLike {
  get(name: string): unknown
  inject(deps: readonly string[], callback: (scope: ClientContextLike) => unknown): unknown
  effect(setup: () => () => void, label?: string): unknown
}

interface SlotRegisterOptions {
  readonly name: string
  readonly key?: string
  readonly id?: string
  readonly order?: number
}

interface SlotsLike {
  inject(name: string, factory: () => () => void): () => void
  register<P extends object>(
    options: SlotRegisterOptions,
    component: React.ComponentType<P>,
  ): () => void
}

interface GuideEntryLike {
  readonly id: string
  readonly order: number
  readonly title: () => string
  readonly description: () => string
}

interface TabDefinitionLike {
  readonly id: string
  readonly kind: string
  readonly priority: 'extension'
  readonly title: () => string
  readonly guide: readonly GuideEntryLike[]
}

interface SidebarRightTabsLike {
  register(definition: TabDefinitionLike): () => void
}

interface UiWorkspaceLike {
  startSession(
    workspaceId?: string,
    options?: { readonly prompt?: string; readonly whenDraftExists?: 'append' },
  ): void
}

interface SessionEntryLike {
  readonly cwd?: string | undefined
}

interface SessionsStateLike {
  readonly byId: Readonly<Record<string, SessionEntryLike | undefined>>
}

type UseSessionsLike = (
  selector: (state: SessionsStateLike) => string | undefined,
) => string | undefined

interface TaskTabProps {
  readonly sessionId?: string | undefined
  readonly useSessions?: UseSessionsLike | undefined
}

const useNoSessions: UseSessionsLike = () => undefined

export const inject: string[] = []

/** 注册右侧页签与内容；uiWorkspace 是可选能力，缺失时按钮禁用而不是隐藏。 */
export function apply(ctx: ClientContextLike): void {
  if (typeof ctx.inject !== 'function') {
    console.warn(`[${PLUGIN_NAME}] ctx.inject is unavailable; DIP panel not registered.`)
    return
  }
  const client = createPanelClient()
  const starterStore = createSessionStore()
  ctx.inject(['uiWorkspace'], (inner) => {
    const ui = readUiWorkspace(inner.get('uiWorkspace'))
    const starter: StartSession | undefined =
      ui === undefined
        ? undefined
        : (prompt) => {
            ui.startSession(undefined, { prompt, whenDraftExists: 'append' })
          }
    starterStore.set(starter)
    return () => {
      starterStore.set(undefined)
    }
  })
  ctx.inject(['slots', 'sidebarRightTabs'], (scope) => {
    const slots = readSlots(scope.get('slots'))
    const tabs = readTabs(scope.get('sidebarRightTabs'))
    if (slots === undefined || tabs === undefined) {
      console.warn(`[${PLUGIN_NAME}] slots or sidebarRightTabs unavailable; panel not registered.`)
      return
    }
    function TaskTab(props: TaskTabProps): React.ReactElement {
      const useSessions = props.useSessions ?? useNoSessions
      const cwd = useSessions((state) =>
        props.sessionId === undefined ? undefined : state.byId[props.sessionId]?.cwd,
      )
      return <App client={client} starterStore={starterStore} workspaceRoot={cwd} />
    }
    function TabTitle(): React.ReactElement {
      return <span>{M.title}</span>
    }
    scope.effect(
      () =>
        tabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          priority: 'extension',
          title: () => M.title,
          guide: [
            {
              id: 'issue-panel',
              order: 20,
              title: () => M.title,
              description: () => M.guideDescription,
            },
          ],
        }),
      `${PLUGIN_NAME}: tab type`,
    )
    scope.effect(
      () =>
        slots.inject('sidebar.right.pane.tab', () =>
          slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, TaskTab),
        ),
      `${PLUGIN_NAME}: tab content`,
    )
    scope.effect(
      () =>
        slots.inject('sidebar.right.pane.tab.title', () =>
          slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, TabTitle),
        ),
      `${PLUGIN_NAME}: tab title`,
    )
  })
  ctx.inject(['slots'], (scope) => {
    const slots = readSlots(scope.get('slots'))
    if (slots === undefined) {
      console.warn(`[${PLUGIN_NAME}] slots unavailable; next-step suggestions not registered.`)
      return
    }
    registerNextStepsSlots(scope, slots)
  })
}

/** 注册隐藏建议块的 fence 层与输入框上方的建议条；slot 未声明时由 slots.inject 等待。 */
function registerNextStepsSlots(scope: ClientContextLike, slots: SlotsLike): void {
  scope.effect(
    () =>
      slots.inject('conversation.chat.markdown.fence', () =>
        slots.register(
          {
            name: 'conversation.chat.markdown.fence',
            id: 'issue-panel.hide-next-steps',
            key: NEXT_STEPS_LANG,
          },
          HideNextStepsFence,
        ),
      ),
    `${PLUGIN_NAME}: hide next steps fence`,
  )
  scope.effect(
    () =>
      slots.inject('conversation.input.dock', () =>
        slots.register(
          { name: 'conversation.input.dock', id: 'issue-panel.next-steps', order: 15 },
          NextStepsStrip,
        ),
      ),
    `${PLUGIN_NAME}: next steps strip`,
  )
}

function readSlots(value: unknown): SlotsLike | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  if (!('inject' in value) || typeof value.inject !== 'function') return undefined
  if (!('register' in value) || typeof value.register !== 'function') return undefined
  return value as SlotsLike
}

function readTabs(value: unknown): SidebarRightTabsLike | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  if (!('register' in value) || typeof value.register !== 'function') return undefined
  return value as SidebarRightTabsLike
}

function readUiWorkspace(value: unknown): UiWorkspaceLike | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  if (!('startSession' in value) || typeof value.startSession !== 'function') return undefined
  return value as UiWorkspaceLike
}
