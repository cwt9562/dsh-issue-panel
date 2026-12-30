import * as React from 'react'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { App } from './app.tsx'
import type { PanelClient } from './rpc.ts'
import { createSessionStore } from './session.ts'

afterEach(cleanup)

const unusedClient: PanelClient = {
  snapshot: () => Promise.reject(new Error('unused')),
  envCheck: () => Promise.reject(new Error('unused')),
  action: () => Promise.reject(new Error('unused')),
}

describe('App', () => {
  it('顶部有 Issue、PR、Wiki、帮助、环境检查五个页签，帮助目前是置灰占位', () => {
    render(
      <App client={unusedClient} starterStore={createSessionStore()} workspaceRoot={undefined} />,
    )

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent.trim())).toEqual([
      'Issue',
      'PR',
      'Wiki',
      '帮助',
      '环境检查',
    ])
    const help = screen.getByRole<HTMLButtonElement>('tab', { name: '帮助' })
    expect(help.disabled).toBe(true)
    expect(help.getAttribute('title')).toBe('帮助页以后再做')
    expect(help.querySelector('[data-icon="help"]')).not.toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('tab', { name: '环境检查' }).disabled).toBe(false)
  })
})
