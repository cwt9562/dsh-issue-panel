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
  it('顶部有 Issue、PR、Wiki、教程、环境检查五个页签，教程目前是置灰占位', () => {
    render(
      <App client={unusedClient} starterStore={createSessionStore()} workspaceRoot={undefined} />,
    )

    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent.trim())).toEqual([
      'Issue',
      'PR',
      'Wiki',
      '教程',
      '环境检查',
    ])
    const tutorial = screen.getByRole<HTMLButtonElement>('tab', { name: '教程' })
    expect(tutorial.disabled).toBe(true)
    expect(tutorial.getAttribute('title')).toBe('教程页以后再做')
    expect(screen.getByRole<HTMLButtonElement>('tab', { name: '环境检查' }).disabled).toBe(false)
  })
})
