import * as React from 'react'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { IssueDetail } from './issue-detail.tsx'
import { githubIssue, makeDerived, panelSnapshot } from './issue-test-support.ts'

afterEach(cleanup)

describe('IssueDetail', () => {
  it('详情页展示快照 warnings，能看到写后刷新失败与回退警告', () => {
    const item = githubIssue({ derived: makeDerived('closing') })
    const snapshot = panelSnapshot([item], {
      warnings: [
        '写操作已成功，但刷新最新快照失败：网络中断',
        '刷新失败，显示的是 2026-01-01T00:00:00.000Z 读取的缓存：超时',
      ],
    })
    render(
      <IssueDetail
        item={item}
        snapshot={snapshot}
        canStartSession={false}
        onStartSession={vi.fn()}
        onBack={vi.fn()}
        onAction={vi.fn(() => Promise.resolve(true))}
        prepareAction={vi.fn(() => Promise.resolve(null))}
      />,
    )

    expect(screen.getByText(/写操作已成功，但刷新最新快照失败/)).toBeTruthy()
    expect(screen.getByText(/刷新失败，显示的是/)).toBeTruthy()
  })
})
