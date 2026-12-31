import * as React from 'react'

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { IssueView, WorkflowSnapshot } from '../protocol/workflow.ts'
import { IssueBoard } from './issue-board.tsx'
import { githubIssue, makeDerived } from './issue-test-support.ts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

class ControlledResizeObserver {
  static instances: ControlledResizeObserver[] = []
  private readonly callback: ResizeObserverCallback
  private readonly targets = new Set<Element>()

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    ControlledResizeObserver.instances.push(this)
  }

  observe(target: Element): void {
    this.targets.add(target)
  }

  unobserve(target: Element): void {
    this.targets.delete(target)
  }

  disconnect(): void {
    this.targets.clear()
  }

  emit(width: number): void {
    const entries = [...this.targets].map(
      (target) =>
        ({
          target,
          contentRect: { width },
        }) as unknown as ResizeObserverEntry,
    )
    this.callback(entries, this)
  }
}

function snapshot(
  items: readonly IssueView[],
  overrides: Partial<WorkflowSnapshot> = {},
): WorkflowSnapshot {
  return {
    workspaceRoot: 'D:\\workspaces\\issue-panel-demo',
    backend: 'github',
    repo: 'example/demo',
    viewer: 'alice',
    items,
    fetchedAt: Date.UTC(2026, 11, 28, 5, 0, 0),
    warnings: [],
    fromCache: false,
    ...overrides,
  }
}

function sampleItems(): IssueView[] {
  return [
    githubIssue({
      key: 'github:1',
      ref: '#1',
      number: 1,
      title: '总票',
      derived: makeDerived('umbrella'),
      children: ['github:2', 'github:3'],
      childTotal: 2,
    }),
    githubIssue({
      key: 'github:2',
      ref: '#2',
      number: 2,
      title: '子票修复',
      parent: 'github:1',
      derived: makeDerived('ready'),
      needsMe: true,
      labels: ['bug'],
      assignees: ['alice'],
      milestone: 'v2.0',
    }),
    githubIssue({
      key: 'github:3',
      ref: '#3',
      number: 3,
      title: '等待验收的子票',
      parent: 'github:1',
      derived: makeDerived('awaiting-acceptance'),
    }),
    githubIssue({
      key: 'github:4',
      ref: '#4',
      number: 4,
      title: '卡住的票',
      derived: makeDerived('ready', { blocked: true }),
      labels: ['enhancement', 'ready-for-agent'],
      assignees: ['bob'],
      milestone: 'v2.0',
    }),
    githubIssue({
      key: 'github:5',
      ref: '#5',
      number: 5,
      title: '已关闭的票',
      state: 'closed',
      derived: makeDerived('closed'),
    }),
    githubIssue({
      key: 'github:6',
      ref: '#6',
      number: 6,
      title: '已放弃的票',
      labels: ['enhancement', 'wontfix'],
      derived: makeDerived('abandoned'),
    }),
    githubIssue({
      key: 'github:7',
      ref: '#7',
      number: 7,
      title: '待结票的票',
      derived: makeDerived('closing'),
      assignees: ['alice'],
    }),
  ]
}

function renderBoard(
  data: WorkflowSnapshot,
  options: { readonly canStartSession?: boolean; readonly refreshing?: boolean } = {},
) {
  const onOpen = vi.fn()
  const onStart = vi.fn()
  const onRefresh = vi.fn()
  render(
    <IssueBoard
      snapshot={data}
      refreshing={options.refreshing ?? false}
      canStartSession={options.canStartSession ?? true}
      onRefresh={onRefresh}
      onOpen={onOpen}
      onStartSession={onStart}
    />,
  )
  return { onOpen, onStart, onRefresh }
}

const SAMPLE_TITLES = [
  '总票',
  '子票修复',
  '等待验收的子票',
  '卡住的票',
  '已关闭的票',
  '已放弃的票',
  '待结票的票',
] as const

function visibleTicketTitles(): string[] {
  const known = new Set<string>(SAMPLE_TITLES)
  return screen
    .queryAllByRole('button')
    .map((button) => button.textContent.trim())
    .filter((title) => known.has(title))
}

describe('IssueBoard', () => {
  it('默认未关闭桶，顶部是紧凑工作区 hero，不再有旧的布局与开关', () => {
    renderBoard(snapshot(sampleItems()))

    expect(screen.getByRole('heading', { level: 1, name: 'issue-panel-demo' })).toBeTruthy()
    expect(screen.getByText('GitHub')).toBeTruthy()
    const updated = screen.getByText(/数据时间/)
    const register = screen.getByRole('button', { name: '登记' })
    const refresh = screen.getByRole('button', { name: '刷新' })
    expect(screen.queryByText(/共 \d+ 张票/)).toBeNull()
    // 数据时间与两个操作按钮共享底部操作行。
    expect(updated.parentElement?.parentElement).toBe(register.parentElement?.parentElement)
    expect(refresh.parentElement).toBe(register.parentElement)
    expect(
      [...(register.parentElement?.children ?? [])].map((button) => button.textContent.trim()),
    ).toEqual(['刷新', '登记'])
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByText(/^显示 \d+ \/ \d+$/)).toBeNull()

    expect(screen.getByRole('button', { name: '全部 7' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(screen.getByRole('button', { name: '未关闭 5' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: '待收尾 2' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(screen.getByRole('button', { name: '已阻塞 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已关闭 2' })).toBeTruthy()

    expect(visibleTicketTitles()).toEqual([
      '总票',
      '子票修复',
      '等待验收的子票',
      '卡住的票',
      '待结票的票',
    ])
    expect(screen.queryByRole('button', { name: '已关闭的票' })).toBeNull()
    expect(screen.queryByRole('button', { name: '已放弃的票' })).toBeNull()
    expect(screen.queryByRole('button', { name: '按阶段' })).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getAllByRole('button', { name: '展开或折叠子票' })).toHaveLength(1)
  })

  it('状态筛选项独立计数；待收尾保留祖先但只显示命中的票', () => {
    renderBoard(snapshot(sampleItems()))

    fireEvent.click(screen.getByRole('button', { name: '待收尾 2' }))
    expect(visibleTicketTitles()).toEqual(['总票', '等待验收的子票', '待结票的票'])
    expect(screen.queryByRole('button', { name: '子票修复' })).toBeNull()
    expect(screen.getByRole('button', { name: '未关闭 5' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已阻塞 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已关闭 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '清除' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '已阻塞 1' }))
    expect(visibleTicketTitles()).toEqual(['卡住的票'])
    expect(screen.queryByRole('button', { name: '总票' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '已关闭 2' }))
    expect(visibleTicketTitles()).toEqual(['已关闭的票', '已放弃的票'])
    expect(screen.queryByRole('button', { name: '卡住的票' })).toBeNull()
    expect(screen.getByRole('button', { name: '未关闭 5' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '未关闭 5' }))
    expect(screen.getByRole('button', { name: '未关闭 5' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(visibleTicketTitles()).toEqual([
      '总票',
      '子票修复',
      '等待验收的子票',
      '卡住的票',
      '待结票的票',
    ])
    expect(screen.queryByRole('button', { name: '清除' })).toBeNull()
  })

  it('五个状态筛选共用一个连体按钮组，全部显示所有状态的票', () => {
    renderBoard(snapshot(sampleItems()))
    const group = screen.getByRole('group', { name: '状态筛选' })

    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['全部 7', '未关闭 5', '待收尾 2', '已阻塞 1', '已关闭 2'])

    const all = within(group).getByRole('button', { name: '全部 7' })
    expect(all.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(all)
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(visibleTicketTitles()).toEqual([...SAMPLE_TITLES])
    expect(screen.getByRole('button', { name: '未关闭 5' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(screen.getByRole('button', { name: '清除' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '清除' }))
    expect(visibleTicketTitles()).not.toContain('已关闭的票')
    expect(screen.getByRole('button', { name: '未关闭 5' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
  })

  it('搜索只匹配标题或编号；命中子票保留祖先，空结果可清除筛选', () => {
    renderBoard(snapshot(sampleItems()))
    const search = screen.getByPlaceholderText('搜索标题或编号')

    fireEvent.change(search, { target: { value: '修复' } })
    expect(visibleTicketTitles()).toEqual(['总票', '子票修复'])
    expect(screen.getByRole('button', { name: '全部 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '未关闭 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '待收尾 0' })).toBeTruthy()

    fireEvent.change(search, { target: { value: 'bug' } })
    expect(visibleTicketTitles()).toEqual([])
    expect(screen.getByRole('button', { name: '全部 0' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '未关闭 0' })).toBeTruthy()
    expect(screen.getByText('没有符合条件的工单。')).toBeTruthy()
    expect(screen.getByText('可以换个搜索词，或清除筛选条件。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '清除筛选' }))
    expect(visibleTicketTitles()).toEqual([
      '总票',
      '子票修复',
      '等待验收的子票',
      '卡住的票',
      '待结票的票',
    ])
    expect(screen.getByRole('button', { name: '全部 7' })).toBeTruthy()
    expect(screen.getByPlaceholderText<HTMLInputElement>('搜索标题或编号').value).toBe('')

    fireEvent.change(search, { target: { value: '#7' } })
    expect(visibleTicketTitles()).toEqual(['待结票的票'])
    expect(screen.getByRole('button', { name: '全部 1' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '总票' })).toBeNull()
  })

  it('指派人与里程碑都是单选下拉，默认项、未指派和无里程碑齐全，条件取交集', () => {
    renderBoard(snapshot(sampleItems()))
    const assignee = screen.getByLabelText<HTMLSelectElement>('按指派人筛选')
    const milestone = screen.getByLabelText<HTMLSelectElement>('按里程碑筛选')
    expect(assignee.multiple).toBe(false)
    expect(milestone.multiple).toBe(false)
    expect([...assignee.options].map((option) => option.textContent)).toEqual([
      '指派人',
      '未指派',
      '@alice',
      '@bob',
    ])
    expect([...milestone.options].map((option) => option.textContent)).toEqual([
      '里程碑',
      '无里程碑',
      '2.0.0',
    ])
    expect(assignee.closest('label')?.querySelectorAll('svg[data-icon]')).toHaveLength(1)
    expect(
      assignee.closest('label')?.querySelector('svg[data-icon]')?.getAttribute('data-icon'),
    ).toBe('chevronDown')
    expect(milestone.closest('label')?.querySelectorAll('svg[data-icon]')).toHaveLength(1)
    expect(assignee.title).toBe('指派人')
    expect(milestone.title).toBe('里程碑')

    fireEvent.change(assignee, { target: { value: 'alice' } })
    expect(assignee.title).toBe('@alice')
    expect(screen.getByRole('button', { name: '全部 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '未关闭 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '待收尾 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已阻塞 0' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已关闭 0' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '总票' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '待结票的票' })).toBeTruthy()

    fireEvent.change(milestone, { target: { value: 'v2.0' } })
    expect(milestone.title).toBe('2.0.0')
    expect(visibleTicketTitles()).toEqual(['总票', '子票修复'])
    expect(screen.getByRole('button', { name: '全部 1' })).toBeTruthy()
    expect(assignee.value).toBe('alice')

    fireEvent.click(screen.getByRole('button', { name: '清除' }))
    expect(visibleTicketTitles()).toEqual([
      '总票',
      '子票修复',
      '等待验收的子票',
      '卡住的票',
      '待结票的票',
    ])
    expect(screen.getByRole('button', { name: '全部 7' })).toBeTruthy()
    expect(screen.getByLabelText<HTMLSelectElement>('按指派人筛选').value).toBe('')
    expect(screen.getByLabelText<HTMLSelectElement>('按里程碑筛选').value).toBe('')

    fireEvent.change(screen.getByLabelText<HTMLSelectElement>('按指派人筛选'), {
      target: { value: '__none__' },
    })
    expect(screen.getByRole('button', { name: '全部 4' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '未关闭 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '总票' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '等待验收的子票' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '已关闭 2' })).toBeTruthy()
  })

  it('树形父票可以折叠和展开，回归仍只保留树形', () => {
    renderBoard(snapshot(sampleItems()))
    const toggle = screen.getByRole('button', { name: '展开或折叠子票' })
    fireEvent.click(toggle)
    expect(visibleTicketTitles()).toEqual(['总票', '卡住的票', '待结票的票'])
    expect(screen.getByRole('button', { name: '未关闭 5' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '展开或折叠子票' }))
    expect(visibleTicketTitles()).toEqual([
      '总票',
      '子票修复',
      '等待验收的子票',
      '卡住的票',
      '待结票的票',
    ])
  })

  it('列表可见行按白 / 灰交替显示斑马纹', () => {
    renderBoard(snapshot(sampleItems()))

    const rows = screen.getAllByRole('article')
    expect(rows).toHaveLength(5)
    const backgrounds = rows.map((row) => row.style.background)
    expect(backgrounds[1]).not.toBe(backgrounds[0])
    expect(backgrounds[1]).toBe(backgrounds[3])
    expect(backgrounds[2]).toBe(backgrounds[0])
    expect(backgrounds[4]).toBe(backgrounds[0])
  })

  it('按看板容器宽度切换窄栏三行，拖宽后恢复宽栏两行', () => {
    ControlledResizeObserver.instances = []
    vi.stubGlobal('ResizeObserver', ControlledResizeObserver)
    renderBoard(snapshot(sampleItems()))
    const title = (): HTMLElement => screen.getByRole('button', { name: '子票修复' })
    expect(title().closest('article')?.children).toHaveLength(1)

    act(() => {
      for (const observer of ControlledResizeObserver.instances) observer.emit(300)
    })
    expect(title().closest('article')?.children).toHaveLength(2)
    expect(screen.getAllByRole('article')).toHaveLength(5)

    act(() => {
      for (const observer of ControlledResizeObserver.instances) observer.emit(520)
    })
    expect(title().closest('article')?.children).toHaveLength(1)
  })

  it('折叠后搜索命中的子票仍会展开祖先，让命中行可见', async () => {
    renderBoard(snapshot(sampleItems()))
    fireEvent.click(screen.getByRole('button', { name: '展开或折叠子票' }))
    expect(screen.queryByRole('button', { name: '等待验收的子票' })).toBeNull()

    fireEvent.change(screen.getByPlaceholderText('搜索标题或编号'), { target: { value: '#3' } })
    await waitFor(() => {
      expect(visibleTicketTitles()).toEqual(['总票', '等待验收的子票'])
    })
    expect(screen.getByRole('button', { name: '全部 1' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: '展开或折叠子票' }).getAttribute('aria-expanded'),
    ).toBe('true')
  })

  it('登记按主流程提示词开新会话；刷新交给宿主', () => {
    const { onStart, onRefresh } = renderBoard(snapshot(sampleItems()))
    fireEvent.click(screen.getByRole('button', { name: '登记' }))
    expect(onStart).toHaveBeenCalledWith('/flow-to-issue ')
    const refresh = screen.getByRole('button', { name: '刷新' })
    expect(refresh.textContent.trim()).toBe('刷新')
    expect(refresh.querySelector('svg')?.getAttribute('data-icon')).toBe('refresh')
    fireEvent.click(refresh)
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('没有新会话能力时禁用登记；刷新中时刷新按钮不可点', () => {
    renderBoard(snapshot(sampleItems()), { canStartSession: false, refreshing: true })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '登记' }).disabled).toBe(true)
    const refresh = screen.getByRole<HTMLButtonElement>('button', { name: '刷新中…' })
    expect(refresh.disabled).toBe(true)
    expect(refresh.textContent.trim()).toBe('刷新中…')
  })

  it('快照刷新后保留搜索与筛选条件', () => {
    const first = snapshot(sampleItems())
    const view = render(
      <IssueBoard
        snapshot={first}
        refreshing={false}
        canStartSession
        onRefresh={vi.fn()}
        onOpen={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )
    const search = screen.getByPlaceholderText<HTMLInputElement>('搜索标题或编号')
    fireEvent.change(search, { target: { value: '子票' } })
    fireEvent.change(screen.getByLabelText('按指派人筛选'), { target: { value: 'alice' } })
    fireEvent.change(screen.getByLabelText('按里程碑筛选'), { target: { value: 'v2.0' } })
    fireEvent.click(screen.getByRole('button', { name: /^全部 / }))

    view.rerender(
      <IssueBoard
        snapshot={snapshot(sampleItems(), { fetchedAt: first.fetchedAt + 60_000 })}
        refreshing={false}
        canStartSession
        onRefresh={vi.fn()}
        onOpen={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )
    expect(screen.getByPlaceholderText<HTMLInputElement>('搜索标题或编号').value).toBe('子票')
    expect(screen.getByLabelText<HTMLSelectElement>('按指派人筛选').value).toBe('alice')
    expect(screen.getByLabelText<HTMLSelectElement>('按里程碑筛选').value).toBe('v2.0')
    expect(screen.getByRole('button', { name: /^全部 / }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '子票修复' })).toBeTruthy()
  })

  it('快照刷新后保留父票折叠状态', () => {
    const first = snapshot(sampleItems())
    const view = render(
      <IssueBoard
        snapshot={first}
        refreshing={false}
        canStartSession
        onRefresh={vi.fn()}
        onOpen={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '展开或折叠子票' }))
    expect(screen.queryByRole('button', { name: '子票修复' })).toBeNull()

    view.rerender(
      <IssueBoard
        snapshot={snapshot(sampleItems(), { fetchedAt: first.fetchedAt + 60_000 })}
        refreshing={false}
        canStartSession
        onRefresh={vi.fn()}
        onOpen={vi.fn()}
        onStartSession={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: '子票修复' })).toBeNull()
    expect(
      screen.getByRole('button', { name: '展开或折叠子票' }).getAttribute('aria-expanded'),
    ).toBe('false')
  })
})
