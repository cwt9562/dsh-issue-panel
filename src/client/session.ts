/** 新建会话能力：由 client 插件接入 uiWorkspace，React 通过订阅看到它。 */

export type StartSession = (prompt: string) => void

export interface SessionStore {
  readonly get: () => StartSession | undefined
  readonly set: (next: StartSession | undefined) => void
  readonly subscribe: (listener: () => void) => () => void
}

export function createSessionStore(): SessionStore {
  let current: StartSession | undefined
  const listeners = new Set<() => void>()
  const notify = (): void => {
    for (const listener of listeners) listener()
  }
  return {
    get: () => current,
    set: (next) => {
      current = next
      notify()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
