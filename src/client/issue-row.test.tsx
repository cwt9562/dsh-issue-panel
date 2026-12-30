import * as React from 'react'

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { IssueView } from '../protocol/workflow.ts'
import { formatFullTime, formatRelativeTime } from './format.ts'
import { IssueRow, type IssueRowProps } from './issue-row.tsx'
import { githubIssue, localIssue, makeDerived } from './issue-test-support.ts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

type RowOverrides = Partial<
  Pick<IssueRowProps, 'hasChildren' | 'expanded' | 'depth' | 'striped' | 'last' | 'narrow'>
>

function renderRow(overrides: Parameters<typeof githubIssue>[0] = {}, row: RowOverrides = {}) {
  const item = githubIssue({
    derived: makeDerived('ready'),
    updatedAt: '2026-12-28T15:00:00.000Z',
    ...overrides,
  })
  const onOpen = vi.fn()
  const onToggle = vi.fn()
  const onStartSession = vi.fn()
  const view = render(
    <IssueRow
      item={item}
      depth={0}
      hasChildren={false}
      expanded={false}
      canStartSession
      onOpen={onOpen}
      onToggle={onToggle}
      onStartSession={onStartSession}
      {...row}
    />,
  )
  return { ...view, item, onOpen, onToggle, onStartSession }
}

function mockOverflowWidths(): void {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ): number {
    const visible = this.querySelectorAll('[data-other-tag]').length
    if (visible === 0) return 0
    const more = this.querySelector('[aria-label^="还有"]')
    return 90 + visible * 20 + (more === null ? 0 : 20)
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(150)
}

class ImmediateResizeObserver {
  static observeCount = 0
  private readonly callback: ResizeObserverCallback

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }

  observe(): void {
    ImmediateResizeObserver.observeCount += 1
    this.callback([], this)
  }

  unobserve(): void {
    // This fake only models the initial callback.
  }

  disconnect(): void {
    // No retained resources.
  }
}

describe('IssueRow', () => {
  it('显示去前导零编号、两行元信息和相对更新时间', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-28T17:00:00.000Z'))
    const updatedAt = '2026-12-28T15:00:00.000Z'
    const view = renderRow({
      key: 'github:1',
      ref: '#01',
      number: 1,
      title: '登录修复',
      labels: ['bug', 'enhancement', 'task', 'ready-for-agent', 'architecture', 'ui', 'docs'],
      milestone: 'v1.9',
      assignees: ['alice', 'bob', 'carol'],
      updatedAt,
    })

    expect(screen.getByRole('button', { name: '#1' })).toBeTruthy()
    expect(screen.queryByText('#01')).toBeNull()
    expect(screen.getByRole('button', { name: '登录修复' })).toBeTruthy()
    expect(screen.getByText('待实现').getAttribute('title')).toBe('ready-for-agent')
    expect(screen.queryByText('ready-for-agent')).toBeNull()
    expect(screen.getByText('bug')).toBeTruthy()
    expect(screen.getByText('enhancement')).toBeTruthy()
    expect(screen.getByText('task')).toBeTruthy()
    expect(screen.getByText('architecture')).toBeTruthy()
    expect(screen.getByText('ui')).toBeTruthy()
    expect(screen.getByText('docs')).toBeTruthy()
    expect(screen.getByTitle('里程碑 1.9.0')).toBeTruthy()
    expect(screen.getByText('@alice +2').getAttribute('title')).toBe('@alice、@bob、@carol')
    expect(screen.getByText('2 小时前').getAttribute('title')).toBe(formatFullTime(updatedAt))
    const article = view.container.querySelector('article')
    expect(article?.children).toHaveLength(1)
    expect(article?.firstElementChild?.children).toHaveLength(2)
  })

  it('被阻塞时只显示被阻塞，覆盖原始状态标签且不把它收进其他 tag', () => {
    renderRow({
      labels: ['ready-for-agent', 'enhancement'],
      derived: makeDerived('ready', { blocked: true }),
    })

    expect(screen.getByText('被阻塞')).toBeTruthy()
    expect(screen.queryByText('ready-for-agent')).toBeNull()
    expect(screen.queryByText('待实现')).toBeNull()
    expect(screen.getByText('enhancement')).toBeTruthy()
  })

  it('状态标签不区分大小写并显示中文名，类型与其他标签保留原文', () => {
    renderRow({ labels: ['Ready-for-agent', 'Bug', 'Enhancement', 'Task', 'Docs'] })

    const status = screen.getByText('待实现')
    expect(status.getAttribute('title')).toBe('Ready-for-agent')
    expect(status.hasAttribute('data-other-tag')).toBe(false)
    expect(screen.queryByText('Ready-for-agent')).toBeNull()
    expect(screen.getByText('Bug').hasAttribute('data-other-tag')).toBe(false)
    expect(screen.getByText('Enhancement').hasAttribute('data-other-tag')).toBe(false)
    expect(screen.getByText('Task').hasAttribute('data-other-tag')).toBe(false)
    expect(screen.getByText('Docs').getAttribute('data-other-tag')).toBe('Docs')
  })

  it.each([
    ['needs-triage', 'needs-triage', '待分析'],
    ['needs-info', 'needs-info', '待补充'],
    ['ready-for-agent', 'ready', '待实现'],
    ['ready-for-human', 'ready', '待人工'],
    ['wontfix', 'abandoned', '已废弃'],
  ] as const)('状态标签 %s 在 %s 阶段显示为 %s', (raw, stage, label) => {
    renderRow({ labels: [raw], derived: makeDerived(stage) })

    expect(screen.getByText(label).getAttribute('title')).toBe(raw)
    expect(screen.queryByText(raw)).toBeNull()
  })

  it.each([
    ['in-progress', '实现中'],
    ['awaiting-acceptance', '待验收'],
    ['closing', '待结票'],
    ['umbrella', '总票'],
    ['closed', '已关闭'],
  ] as const)(
    'ready-for-agent 标签在 %s 阶段显示阶段名 %s，不显示过时的就绪标签',
    (stage, label) => {
      renderRow({ labels: ['ready-for-agent'], derived: makeDerived(stage) })

      expect(screen.getByText(label).getAttribute('title')).toBe('ready-for-agent')
      expect(screen.queryByText('待实现')).toBeNull()
    },
  )

  it('验收通过后状态标签是待结票，与主推的结票按钮一致', () => {
    renderRow({
      labels: ['ready-for-agent', 'enhancement'],
      derived: makeDerived('closing'),
    })

    expect(screen.getByText('待结票').getAttribute('title')).toBe('ready-for-agent')
    expect(screen.getByRole('button', { name: '结票' })).toBeTruthy()
    expect(screen.queryByText('待实现')).toBeNull()
  })

  it('没有状态标签时仍显示推导阶段，被打回和子票进度不进入列表行', () => {
    renderRow({
      labels: ['bug', 'docs'],
      derived: makeDerived('ready', { rejected: true }),
      childClosed: 1,
      childTotal: 3,
    })

    expect(screen.getByText('待实现').getAttribute('title')).toBeNull()
    expect(screen.getByText('bug')).toBeTruthy()
    expect(screen.getByText('docs')).toBeTruthy()
    expect(screen.queryByText('ready-for-agent')).toBeNull()
    expect(screen.queryByText(/被打回/)).toBeNull()
    expect(screen.queryByText(/子票/)).toBeNull()
  })

  it('本地票没有 Labels 行时按 Status 区分待人工', () => {
    const item = localIssue(makeDerived('ready'), {
      localStatus: 'ready-for-human',
      labels: [],
    })
    render(
      <IssueRow
        item={item}
        depth={0}
        hasChildren={false}
        expanded={false}
        canStartSession
        onOpen={vi.fn()}
        onToggle={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )

    expect(screen.getByText('待人工').getAttribute('title')).toBe('ready-for-human')
    expect(screen.queryByText('待实现')).toBeNull()
  })

  it('没有指派人时显示未指派', () => {
    renderRow({ assignees: [] })

    expect(screen.getByText('未指派')).toBeTruthy()
  })

  it('只有编号和标题打开详情，点标签或行空白不触发', () => {
    const { onOpen, item } = renderRow({ labels: ['bug', 'docs'] })

    fireEvent.click(screen.getByRole('button', { name: '#42' }))
    fireEvent.click(screen.getByRole('button', { name: '演示工单' }))
    fireEvent.click(screen.getByText('docs'))
    const article = screen.getByRole('article')
    fireEvent.click(article)

    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(onOpen).toHaveBeenNthCalledWith(1, item.key)
    expect(onOpen).toHaveBeenNthCalledWith(2, item.key)
  })

  it('只有有子票的父票才显示折叠按钮', () => {
    const leaf = renderRow()
    expect(screen.queryByRole('button', { name: '展开或折叠子票' })).toBeNull()
    expect(leaf.container.querySelector('article')?.children).toHaveLength(1)
    leaf.unmount()

    const { onToggle, item } = renderRow({}, { hasChildren: true, expanded: false })
    const toggle = screen.getByRole('button', { name: '展开或折叠子票' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(onToggle).toHaveBeenCalledWith(item.key)
  })

  it('其他 tag 放不下时收成 +N，悬停可看全部', async () => {
    mockOverflowWidths()
    renderRow({
      labels: ['docs', 'ui', 'architecture', 'accessibility'],
      assignees: [],
    })

    await waitFor(() => {
      expect(screen.getByText('+2')).toBeTruthy()
    })
    expect(screen.getByText('docs')).toBeTruthy()
    expect(screen.getByText('ui')).toBeTruthy()
    expect(screen.queryByText('architecture')).toBeNull()
    expect(screen.queryByText('accessibility')).toBeNull()
    const more = screen.getByText('+2')
    expect(more.getAttribute('title')).toBe('docs、ui、architecture、accessibility')
    expect(more.getAttribute('aria-label')).toBe('还有 2 个标签：architecture、accessibility')
  })

  it('浏览器式 ResizeObserver 初始回调不会让 +N 在 0 和 N 之间抖动', async () => {
    ImmediateResizeObserver.observeCount = 0
    vi.stubGlobal('ResizeObserver', ImmediateResizeObserver)
    mockOverflowWidths()
    renderRow({
      labels: ['docs', 'ui', 'architecture', 'accessibility'],
      assignees: [],
    })

    await waitFor(() => {
      expect(screen.getByText('+2')).toBeTruthy()
    })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(ImmediateResizeObserver.observeCount).toBe(1)
    expect(screen.getByText('+2')).toBeTruthy()
  })

  it('旧快照缺少 milestone 字段时忽略它，不显示 undefined', () => {
    const legacy = {
      ...githubIssue({ derived: makeDerived('ready') }),
      milestone: undefined,
    } as unknown as IssueView
    const view = render(
      <IssueRow
        item={legacy}
        depth={0}
        hasChildren={false}
        expanded={false}
        canStartSession
        onOpen={vi.fn()}
        onToggle={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )

    expect(view.container.textContent).not.toContain('里程碑')
    expect(view.container.textContent).not.toContain('undefined')
  })

  it('斑马纹行带底色，hover 时临时覆盖为悬停底色', () => {
    const { container } = renderRow({}, { striped: true })
    const article = container.querySelector('article')
    const zebra = article?.style.background
    expect(zebra).not.toBe('transparent')

    if (article !== null) {
      fireEvent.mouseEnter(article)
      expect(article.style.background).not.toBe(zebra)
      expect(article.style.background).not.toBe('transparent')
      fireEvent.mouseLeave(article)
      expect(article.style.background).toBe(zebra)
    }
  })

  it('窄栏三段依次是标题；指派与状态/按钮；标签与时间，标签单行且溢出收 +N', async () => {
    mockOverflowWidths()
    const { container, item } = renderRow(
      {
        title: '窄栏里完整显示这个较长的工单标题',
        labels: [
          'bug',
          'enhancement',
          'task',
          'ready-for-agent',
          'architecture',
          'accessibility',
          'ui',
          'docs',
        ],
        milestone: 'v1.9',
        assignees: ['alice', 'bob', 'carol'],
      },
      { narrow: true },
    )
    const title = screen.getByRole('button', { name: '窄栏里完整显示这个较长的工单标题' })
    const headline = title.parentElement
    const content = headline?.parentElement
    expect(content?.children).toHaveLength(3)
    expect(headline?.textContent).not.toContain('待实现')
    expect(title.style.whiteSpace).toBe('nowrap')
    expect(title.style.overflow).toBe('hidden')
    expect(title.style.textOverflow).toBe('ellipsis')
    expect(screen.getByTitle(/^用 .+ 开新会话$/).closest('article')).toBe(
      container.querySelector('article'),
    )

    const statusRow = content?.children[1] as HTMLElement
    expect(statusRow.textContent).toContain('@alice +2')
    const status = screen.getByText('待实现')
    expect(status.getAttribute('title')).toBe('ready-for-agent')
    expect(statusRow.contains(status)).toBe(true)
    expect(statusRow.contains(screen.getByTitle(/^用 .+ 开新会话$/))).toBe(true)
    expect(statusRow.contains(screen.getByTitle(formatFullTime(item.updatedAt)))).toBe(false)

    const metaRow = content?.children[2] as HTMLElement
    const tagLine = metaRow.firstElementChild as HTMLElement
    await waitFor(() => {
      expect(screen.getByText('+2')).toBeTruthy()
    })
    for (const label of ['bug', 'enhancement', 'task', 'architecture', 'accessibility']) {
      expect(tagLine.textContent).toContain(label)
    }
    expect(tagLine.style.flexWrap).toBe('nowrap')
    expect(tagLine.style.overflow).toBe('hidden')
    expect(metaRow.textContent).not.toContain('待实现')
    expect(metaRow.contains(screen.getByTitle('里程碑 1.9.0'))).toBe(true)
    expect(metaRow.contains(screen.getByTitle(formatFullTime(item.updatedAt)))).toBe(true)
    expect(screen.queryByText('ui')).toBeNull()
    expect(screen.queryByText('docs')).toBeNull()
    const more = screen.getByText('+2')
    expect(more.getAttribute('title')).toBe('architecture、accessibility、ui、docs')
    expect(more.getAttribute('aria-label')).toBe('还有 2 个标签：ui、docs')
  })

  it('窄栏没有标签时仍把更新时间放在第三行右侧', () => {
    const { container, item } = renderRow({ labels: [] }, { narrow: true })
    const content = within(container).getByRole('article').lastElementChild
    expect(content).not.toBeNull()
    if (content === null) return
    const statusRow = content.children[1] as HTMLElement
    const metaRow = content.children[2] as HTMLElement

    expect(content.children).toHaveLength(3)
    expect(statusRow.textContent).toContain('未指派')
    expect(statusRow.textContent).not.toContain(formatRelativeTime(item.updatedAt))
    expect(metaRow.contains(screen.getByTitle(formatFullTime(item.updatedAt)))).toBe(true)
  })

  it('窄栏根级叶票不预留箭头槽；父票和子票共用槽，且每级只缩进 8px', () => {
    const leaf = renderRow({}, { narrow: true })
    const leafArticle = within(leaf.container).getByRole('article')
    expect(leafArticle.style.paddingLeft).toBe('10px')
    expect(leafArticle.children).toHaveLength(1)
    expect(leafArticle.firstElementChild?.tagName).toBe('DIV')

    const parent = renderRow({}, { narrow: true, hasChildren: true, expanded: true })
    const parentArticle = within(parent.container).getByRole('article')
    const parentSlot = parentArticle.firstElementChild as HTMLElement
    expect(parentArticle.style.paddingLeft).toBe('8px')
    expect(parentSlot.style.width).toBe('16px')
    expect(within(parentSlot).getByRole('button', { name: '展开或折叠子票' })).toBeTruthy()

    const child = renderRow({}, { narrow: true, depth: 1 })
    const childArticle = within(child.container).getByRole('article')
    expect(childArticle.style.paddingLeft).toBe('16px')
    expect((childArticle.firstElementChild as HTMLElement).style.width).toBe('16px')
    const grandchild = renderRow({}, { narrow: true, depth: 2 })
    expect(within(grandchild.container).getByRole('article').style.paddingLeft).toBe('24px')
    const wideChild = renderRow({}, { depth: 1 })
    expect(within(wideChild.container).getByRole('article').style.paddingLeft).toBe('24px')
  })
})
