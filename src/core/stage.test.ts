import { describe, expect, it } from 'vitest'

import {
  CHAT_ACTION,
  FLOW,
  type LocalRecord,
  type PullRequestInfo,
  type ReviewInfo,
  type StageInfo,
  type WorkItem,
} from '../protocol/workflow.ts'
import { buildIssueViews, deriveStage, withLinkedChildren } from './stage.ts'

function github(overrides: Partial<WorkItem> = {}): WorkItem {
  return {
    key: 'github:1',
    ref: '#1',
    number: 1,
    title: '工单',
    url: 'https://example.test/issues/1',
    body: '',
    state: 'open',
    labels: [],
    milestone: null,
    author: 'alice',
    assignees: [],
    parent: null,
    children: [],
    blockedCount: 0,
    createdAt: null,
    updatedAt: null,
    closedAt: null,
    source: 'github',
    localStatus: null,
    records: [],
    prs: [],
    ...overrides,
  }
}

function local(overrides: Partial<WorkItem> = {}): WorkItem {
  return github({
    key: 'local:.scratch/demo/issues/01-a.md',
    ref: '#01',
    title: '本地工单',
    url: null,
    author: null,
    source: 'local',
    localStatus: null,
    ...overrides,
  })
}

function pull(overrides: Partial<PullRequestInfo> = {}): PullRequestInfo {
  return {
    number: 7,
    title: '实现',
    url: 'https://example.test/pull/7',
    state: 'open',
    isDraft: false,
    headSha: 'head',
    headRefName: 'feat',
    baseRefName: 'main',
    author: 'alice',
    mergedAt: null,
    requestedReviewers: [],
    reviews: [],
    closingIssues: [1],
    additions: 1,
    deletions: 0,
    changedFiles: 1,
    checks: 'SUCCESS',
    reviewDecision: null,
    ...overrides,
  }
}

function review(
  login: string,
  state: ReviewInfo['state'],
  commitSha = 'head',
  submittedAt = '2026-01-01T00:00:00Z',
): ReviewInfo {
  return { login, state, commitSha, submittedAt }
}

function record(
  kind: LocalRecord['kind'],
  at: string,
  verdict: LocalRecord['verdict'] = null,
): LocalRecord {
  return { kind, at, changed: [], evidence: [], verdict, by: null, note: null }
}

function info(item: WorkItem, others: readonly WorkItem[] = []): StageInfo {
  return deriveStage(item, new Map([item, ...others].map((entry) => [entry.key, entry])))
}

describe('withLinkedChildren', () => {
  it('按 parent 键把子票挂到父票并保持输入顺序', () => {
    const root = github({ key: 'github:1', number: 1 })
    const childA = github({ key: 'github:2', number: 2, parent: 'github:1' })
    const childB = github({ key: 'github:3', number: 3, parent: 'github:1' })
    const other = github({ key: 'github:4', number: 4, parent: 'github:99' })

    const linked = withLinkedChildren([root, childA, childB, other])

    expect(linked[0]?.children).toEqual(['github:2', 'github:3'])
    expect(linked[1]?.children).toEqual([])
    expect(linked[3]?.children).toEqual([])
  })

  it('输入本身已有的 children 会被重新计算', () => {
    const leaf = github({ children: ['stale'] })
    expect(withLinkedChildren([leaf])[0]?.children).toEqual([])
  })
})

describe('GitHub 阶段推导', () => {
  it('没有标签时待分析，并推荐分析主技能', () => {
    const result = info(github())
    expect(result.stage).toBe('needs-triage')
    expect(result.primarySkill).toBe(FLOW.triageGrill)
    expect(result.reasons).toContain('没有状态标签')
    expect(result.skillOptions).toEqual(expect.arrayContaining([FLOW.triageGrill, FLOW.toSpec]))
  })

  it('needs-triage 与 needs-info 按标签识别', () => {
    const triage = info(github({ labels: ['needs-triage'] }))
    expect(triage.reasons).toContain('标签 needs-triage')
    const waiting = info(github({ labels: ['needs-info'] }))
    expect(waiting.stage).toBe('needs-info')
    expect(waiting.primarySkill).toBe(FLOW.triageGrill)
  })

  it.each(['ready-for-agent', 'ready-for-human'])('标签 %s 进入待实现', (label) => {
    const result = info(github({ labels: [label] }))
    expect(result.stage).toBe('ready')
    expect(result.primarySkill).toBe(FLOW.impl)
    expect(result.reasons).toContain('标签 ready-for-agent / ready-for-human')
  })

  it('标签大小写不影响识别', () => {
    const result = info(github({ labels: ['READY-FOR-AGENT'] }))
    expect(result.stage).toBe('ready')
  })

  it('有 assignee 的 ready 票视为实现中，并移除待实现主推', () => {
    const result = info(github({ labels: ['ready-for-agent'], assignees: ['bob'] }))
    expect(result.stage).toBe('in-progress')
    expect(result.primarySkill).toBe(FLOW.impl)
    expect(result.reasons).toContain('已指派：@bob')
  })

  it('Draft PR 让工单进入实现中', () => {
    const result = info(github({ labels: ['ready-for-agent'], prs: [pull({ isDraft: true })] }))
    expect(result.stage).toBe('in-progress')
    expect(result.reasons).toContain('PR #7 还是草稿')
  })

  it('非 draft PR 尚未批准时待验收', () => {
    const result = info(github({ prs: [pull()] }))
    expect(result.stage).toBe('awaiting-acceptance')
    expect(result.primarySkill).toBe(FLOW.verify)
    expect(result.skillOptions).toEqual([FLOW.verify, 'code-review'])
    expect(result.reasons).toContain('PR #7 已就绪，等待验收')
  })

  it('当前 head 被非作者批准后待结票', () => {
    const result = info(github({ prs: [pull({ reviews: [review('bob', 'approved')] })] }))
    expect(result.stage).toBe('closing')
    expect(result.primarySkill).toBe(FLOW.close)
    expect(result.skillOptions).toEqual([FLOW.close, FLOW.verify])
    expect(result.reasons.join(' ')).toContain('PR #7 已在当前 head 被 bob 验收')
  })

  it('批准绑定提交：旧 commit 的批准不能进入待结票', () => {
    const result = info(github({ prs: [pull({ reviews: [review('bob', 'approved', 'old')] })] }))
    expect(result.stage).toBe('awaiting-acceptance')
  })

  it('作者自己的批准不算数', () => {
    const result = info(github({ prs: [pull({ reviews: [review('alice', 'approved')] })] }))
    expect(result.stage).toBe('awaiting-acceptance')
  })

  it('Draft PR 即使有批准也仍是实现中', () => {
    const result = info(
      github({ prs: [pull({ isDraft: true, reviews: [review('bob', 'approved')] })] }),
    )
    expect(result.stage).toBe('in-progress')
    expect(result.rejected).toBe(false)
  })

  it('请求修改会让工单回到实现中并标记打回', () => {
    const result = info(github({ prs: [pull({ reviews: [review('bob', 'changes-requested')] })] }))
    expect(result.stage).toBe('in-progress')
    expect(result.rejected).toBe(true)
    expect(result.primarySkill).toBe(FLOW.impl)
    expect(result.reasons).toContain('PR #7 被要求修改')
  })

  it('批准之后又有其他 reviewer 请求修改时按打回处理', () => {
    const reviews = [
      review('bob', 'approved', 'head', '2026-01-01T00:00:00Z'),
      review('carol', 'changes-requested', 'head', '2026-01-02T00:00:00Z'),
    ]
    const result = info(github({ prs: [pull({ reviews })] }))
    expect(result.stage).toBe('in-progress')
    expect(result.rejected).toBe(true)
  })

  it('PR 已合入但工单未关时待结票', () => {
    const result = info(
      github({ prs: [pull({ state: 'merged', mergedAt: '2026-01-03T00:00:00Z' })] }),
    )
    expect(result.stage).toBe('closing')
    expect(result.reasons).toContain('PR #7 已合入，工单还没关')
  })

  it('关闭的工单与 wontfix 分别是已关闭、已废弃', () => {
    expect(info(github({ state: 'closed' }))).toMatchObject({
      stage: 'closed',
      primarySkill: CHAT_ACTION,
    })
    const wontfix = info(github({ labels: ['wontfix'] }))
    expect(wontfix.stage).toBe('abandoned')
    expect(wontfix.primarySkill).toBe(CHAT_ACTION)
    expect(wontfix.reasons).toContain('标签 wontfix')
  })

  it('本地 wontfix 使用 Status 作为原因', () => {
    const result = info(local({ localStatus: 'wontfix' }))
    expect(result.stage).toBe('abandoned')
    expect(result.reasons).toContain('Status: wontfix')
  })
})

describe('总票与阻塞', () => {
  it('子票未全关时父票是总票，主推 Chat', () => {
    const parent = github({ key: 'github:1', children: ['github:2', 'github:3'] })
    const open = github({ key: 'github:2', number: 2, parent: 'github:1' })
    const closed = github({ key: 'github:3', number: 3, parent: 'github:1', state: 'closed' })
    const result = info(parent, [open, closed])
    expect(result.stage).toBe('umbrella')
    expect(result.primarySkill).toBe(CHAT_ACTION)
    expect(result.skillOptions).toEqual([])
    expect(result.reasons).toContain('子票 1/2 已关闭')
  })

  it('子票全关后父票进入待结票', () => {
    const parent = github({ children: ['github:2'] })
    const closed = github({ key: 'github:2', number: 2, parent: 'github:1', state: 'closed' })
    expect(info(parent, [closed])).toMatchObject({ stage: 'closing', primarySkill: FLOW.close })
  })

  it('找不到的子票按未关闭计算', () => {
    const parent = github({ children: ['github:404'] })
    expect(info(parent).stage).toBe('umbrella')
  })

  it('未解除的阻塞只加标记，并把需要开工的主推改成 Chat', () => {
    const result = info(github({ labels: ['ready-for-agent'], blockedCount: 2 }))
    expect(result.stage).toBe('ready')
    expect(result.blocked).toBe(true)
    expect(result.disabledSkills).toEqual([FLOW.impl])
    expect(result.primarySkill).toBe(CHAT_ACTION)
    expect(result.skillOptions).toContain(FLOW.impl)
    expect(result.reasons[0]).toContain('2 个未关闭的阻塞项')
  })

  it('阻塞不会禁用不包含开工技能的阶段', () => {
    const result = info(github({ blockedCount: 1, prs: [pull()] }))
    expect(result.stage).toBe('awaiting-acceptance')
    expect(result.blocked).toBe(true)
    expect(result.disabledSkills).toEqual([])
    expect(result.primarySkill).toBe(FLOW.verify)
  })
})

describe('阶段建议', () => {
  it('bug 票在待分析、待补充、待实现、实现中主推 flow-fix，菜单不含通用流程技能', () => {
    const triage = info(github({ labels: ['bug', 'needs-triage'] }))
    expect(triage.stage).toBe('needs-triage')
    expect(triage.primarySkill).toBe(FLOW.fix)
    expect(triage.skillOptions).toEqual([
      FLOW.fix,
      'diagnosing-bugs',
      'research',
      'prototype',
      'wayfinder',
    ])

    const waiting = info(github({ labels: ['bug', 'needs-info'] }))
    expect(waiting.stage).toBe('needs-info')
    expect(waiting.primarySkill).toBe(FLOW.fix)
    expect(waiting.skillOptions).toEqual([FLOW.fix])

    const ready = info(github({ labels: ['bug', 'ready-for-agent'] }))
    expect(ready.stage).toBe('ready')
    expect(ready.primarySkill).toBe(FLOW.fix)
    expect(ready.skillOptions).toEqual([FLOW.fix])

    const inProgress = info(github({ labels: ['bug', 'ready-for-agent'], assignees: ['bob'] }))
    expect(inProgress.stage).toBe('in-progress')
    expect(inProgress.primarySkill).toBe(FLOW.fix)
    expect(inProgress.skillOptions).toEqual([FLOW.fix, 'diagnosing-bugs'])

    const rejected = info(
      github({
        labels: ['bug', 'ready-for-agent'],
        prs: [pull({ reviews: [review('bob', 'changes-requested')] })],
      }),
    )
    expect(rejected.stage).toBe('in-progress')
    expect(rejected.primarySkill).toBe(FLOW.fix)
    expect(rejected.skillOptions).toEqual([FLOW.fix, 'diagnosing-bugs'])

    for (const options of [
      triage.skillOptions,
      waiting.skillOptions,
      ready.skillOptions,
      inProgress.skillOptions,
    ]) {
      expect(options).not.toContain(FLOW.triageGrill)
      expect(options).not.toContain(FLOW.toSpec)
      expect(options).not.toContain(FLOW.toTickets)
      expect(options).not.toContain(FLOW.assign)
      expect(options).not.toContain(FLOW.impl)
    }
  })

  it('bug 票在待验收与待结票仍由验收和结票主推', () => {
    const awaiting = info(github({ labels: ['bug', 'ready-for-agent'], prs: [pull()] }))
    expect(awaiting.stage).toBe('awaiting-acceptance')
    expect(awaiting.primarySkill).toBe(FLOW.verify)
    expect(awaiting.skillOptions).toEqual([FLOW.verify, 'code-review'])

    const closing = info(
      github({
        labels: ['bug', 'ready-for-agent'],
        prs: [pull({ reviews: [review('bob', 'approved')] })],
      }),
    )
    expect(closing.stage).toBe('closing')
    expect(closing.primarySkill).toBe(FLOW.close)
    expect(closing.skillOptions).toEqual([FLOW.close, FLOW.verify])
  })

  it('enhancement 与无类型标签票保持原有的通用流程建议', () => {
    const triage = info(github({ labels: ['enhancement', 'needs-triage'] }))
    expect(triage.primarySkill).toBe(FLOW.triageGrill)
    expect(triage.skillOptions).toEqual([
      FLOW.triageGrill,
      FLOW.toSpec,
      'research',
      'prototype',
      'wayfinder',
    ])

    const waiting = info(github({ labels: ['enhancement', 'needs-info'] }))
    expect(waiting.primarySkill).toBe(FLOW.triageGrill)
    expect(waiting.skillOptions).toEqual([FLOW.triageGrill, FLOW.toSpec])

    const ready = info(github({ labels: ['enhancement', 'ready-for-agent'] }))
    expect(ready.primarySkill).toBe(FLOW.impl)
    expect(ready.skillOptions).toEqual([
      FLOW.impl,
      FLOW.toTickets,
      FLOW.assign,
      FLOW.toSpec,
      FLOW.triageGrill,
    ])

    const inProgress = info(
      github({ labels: ['enhancement', 'ready-for-agent'], assignees: ['bob'] }),
    )
    expect(inProgress.primarySkill).toBe(FLOW.impl)
    expect(inProgress.skillOptions).toEqual([
      FLOW.impl,
      FLOW.toSpec,
      FLOW.toTickets,
      FLOW.triageGrill,
    ])

    const untyped = info(github({ labels: ['needs-triage'] }))
    expect(untyped.primarySkill).toBe(FLOW.triageGrill)
    expect(untyped.skillOptions).toEqual([
      FLOW.triageGrill,
      FLOW.toSpec,
      'research',
      'prototype',
      'wayfinder',
    ])
  })

  it('本地 bug 票按 Labels 同样走 flow-fix', () => {
    const triage = info(local({ labels: ['bug'], localStatus: 'needs-triage' }))
    expect(triage.primarySkill).toBe(FLOW.fix)

    const ready = info(local({ labels: ['bug'], localStatus: 'ready-for-agent' }))
    expect(ready.primarySkill).toBe(FLOW.fix)
    expect(ready.skillOptions).toEqual([FLOW.fix])

    const nonBug = info(local({ labels: ['enhancement'], localStatus: 'ready-for-agent' }))
    expect(nonBug.primarySkill).toBe(FLOW.impl)
  })

  it('被阻塞的 bug 票禁用 flow-fix 并把主推回退为聊聊', () => {
    const ready = info(github({ labels: ['bug', 'ready-for-agent'], blockedCount: 1 }))
    expect(ready.stage).toBe('ready')
    expect(ready.blocked).toBe(true)
    expect(ready.disabledSkills).toEqual([FLOW.fix])
    expect(ready.primarySkill).toBe(CHAT_ACTION)
    expect(ready.skillOptions).toEqual([FLOW.fix])

    const triage = info(github({ labels: ['bug'], blockedCount: 2 }))
    expect(triage.primarySkill).toBe(CHAT_ACTION)
    expect(triage.disabledSkills).toEqual([FLOW.fix])

    const generic = info(github({ labels: ['enhancement', 'ready-for-agent'], blockedCount: 1 }))
    expect(generic.disabledSkills).toEqual([FLOW.impl])
    expect(generic.primarySkill).toBe(CHAT_ACTION)
  })

  it('待实现与实现中带上流程辅助选项', () => {
    const ready = info(github({ labels: ['ready-for-agent'] }))
    expect(ready.skillOptions).toEqual([
      FLOW.impl,
      FLOW.toTickets,
      FLOW.assign,
      FLOW.toSpec,
      FLOW.triageGrill,
    ])
    expect(info(github({ assignees: ['bob'] })).skillOptions).toEqual([
      FLOW.impl,
      FLOW.toSpec,
      FLOW.toTickets,
      FLOW.triageGrill,
    ])
  })
})

describe('本地阶段推导', () => {
  it('缺少 Status 或状态未知时待分析', () => {
    const missing = info(local())
    expect(missing.stage).toBe('needs-triage')
    expect(missing.reasons).toContain('没有 Status 行')
    const unknown = info(local({ localStatus: 'doing-something' }))
    expect(unknown.stage).toBe('needs-triage')
    expect(unknown.reasons).toContain('Status: doing-something')
  })

  it('needs-info 与 ready-for-* 从 Status 识别', () => {
    expect(info(local({ localStatus: 'needs-info' }))).toMatchObject({
      stage: 'needs-info',
      reasons: ['Status: needs-info'],
    })
    expect(info(local({ localStatus: 'ready-for-agent' })).stage).toBe('ready')
    expect(info(local({ localStatus: 'READY-FOR-HUMAN' })).stage).toBe('ready')
  })

  it('最后一条记录是交付时待验收，不显示实现中', () => {
    const result = info(local({ records: [record('handoff', '2026-01-01T00:00:00Z')] }))
    expect(result.stage).toBe('awaiting-acceptance')
    expect(result.primarySkill).toBe(FLOW.verify)
  })

  it('交付之后的验收通过进入待结票', () => {
    const records = [
      record('handoff', '2026-01-01T00:00:00Z'),
      record('acceptance', '2026-01-02T00:00:00Z', 'accepted'),
    ]
    expect(info(local({ records }))).toMatchObject({ stage: 'closing', primarySkill: FLOW.close })
  })

  it('交付之后的打回回到待实现并标记打回', () => {
    const records = [
      record('handoff', '2026-01-01T00:00:00Z'),
      record('acceptance', '2026-01-02T00:00:00Z', 'rejected'),
    ]
    const result = info(local({ records }))
    expect(result.stage).toBe('ready')
    expect(result.rejected).toBe(true)
    expect(result.primarySkill).toBe(FLOW.impl)
  })

  it('没有更早的交付时，单独的验收记录不会被采纳', () => {
    const records = [
      record('acceptance', '2026-01-02T00:00:00Z', 'accepted'),
      record('handoff', '2026-01-01T00:00:00Z'),
    ]
    // 排序后交付在前、验收在后，所以这里是有效验收；把验收移到交付之前验证孤立验收。
    expect(info(local({ records })).stage).toBe('closing')
    const orphan = info(
      local({
        localStatus: 'ready-for-agent',
        records: [record('acceptance', '2026-01-01T00:00:00Z', 'accepted')],
      }),
    )
    expect(orphan.stage).toBe('ready')
    expect(orphan.rejected).toBe(false)
  })

  it('新的交付会作废之前的通过验收', () => {
    const records = [
      record('handoff', '2026-01-01T00:00:00Z'),
      record('acceptance', '2026-01-02T00:00:00Z', 'accepted'),
      record('handoff', '2026-01-03T00:00:00Z'),
    ]
    expect(info(local({ records })).stage).toBe('awaiting-acceptance')
  })

  it('记录乱序时按时间排序后判断', () => {
    const records = [
      record('acceptance', '2026-01-01T00:00:00Z', 'accepted'),
      record('handoff', '2026-01-02T00:00:00Z'),
      record('acceptance', '2026-01-03T00:00:00Z', 'accepted'),
    ]
    expect(info(local({ records })).stage).toBe('closing')
  })
})

describe('buildIssueViews', () => {
  function views(
    items: readonly WorkItem[],
    viewer: string | null,
  ): ReturnType<typeof buildIssueViews> {
    return buildIssueViews(withLinkedChildren(items), viewer)
  }

  it('汇总子票进度与视图派生信息', () => {
    const parent = github({ key: 'github:1', number: 1, labels: ['ready-for-agent'] })
    const open = github({ key: 'github:2', number: 2, parent: 'github:1' })
    const closed = github({ key: 'github:3', number: 3, parent: 'github:1', state: 'closed' })
    const [rootView] = views([parent, open, closed], null)

    expect(rootView).toMatchObject({ childTotal: 2, childClosed: 1, needsMe: false })
    expect(rootView?.derived.stage).toBe('umbrella')
  })

  it('本地 ready 票即使带 assignee 也仍是 ready，但不会算作待我处理', () => {
    const assigned = local({ key: 'local:a', assignees: ['bob'], localStatus: 'ready-for-agent' })
    const [view] = views([assigned], 'bob')
    expect(view?.derived.stage).toBe('ready')
    expect(view?.needsMe).toBe(false)
  })

  it('待实现、未阻塞、无人认领的票需要我处理', () => {
    const ready = github({ labels: ['ready-for-agent'] })
    expect(views([ready], 'alice')[0]?.needsMe).toBe(true)
    const blocked = github({ labels: ['ready-for-agent'], blockedCount: 1 })
    expect(views([blocked], 'alice')[0]?.needsMe).toBe(false)
    expect(views([ready], null)[0]?.needsMe).toBe(false)
  })

  it('待结票总是需要我处理；终态与总票不需要', () => {
    const closing = github({ prs: [pull({ reviews: [review('bob', 'approved')] })] })
    expect(views([closing], 'alice')[0]?.needsMe).toBe(true)
    const closed = github({ key: 'github:2', state: 'closed' })
    expect(views([closed], 'alice')[0]?.needsMe).toBe(false)
    const abandoned = github({ key: 'github:3', labels: ['wontfix'] })
    expect(views([abandoned], 'alice')[0]?.needsMe).toBe(false)
    const parent = github({ key: 'github:4', children: ['github:5'] })
    const child = github({ key: 'github:5', number: 5, parent: 'github:4' })
    expect(views([parent, child], 'alice')[0]?.needsMe).toBe(false)
  })

  it('被打回的票只在作者或负责人是当前用户时需要我处理', () => {
    const rejectedFor = (author: string, assignees: readonly string[]): WorkItem =>
      github({
        author,
        assignees,
        prs: [pull({ reviews: [review('dave', 'changes-requested')] })],
      })
    expect(views([rejectedFor('alice', [])], 'alice')[0]?.needsMe).toBe(true)
    expect(views([rejectedFor('carol', ['bob'])], 'bob')[0]?.needsMe).toBe(true)
    expect(views([rejectedFor('carol', ['bob'])], 'alice')[0]?.needsMe).toBe(false)
  })

  it('待补充时只有作者需要我处理', () => {
    const waiting = github({ labels: ['needs-info'], author: 'alice' })
    expect(views([waiting], 'alice')[0]?.needsMe).toBe(true)
    expect(views([waiting], 'bob')[0]?.needsMe).toBe(false)
  })

  it('待验收时作者或尚未验收的指定评审人需要我处理', () => {
    const authored = github({ author: 'alice', prs: [pull()] })
    expect(views([authored], 'alice')[0]?.needsMe).toBe(true)
    const requested = github({ author: 'alice', prs: [pull({ requestedReviewers: ['bob'] })] })
    expect(views([requested], 'bob')[0]?.needsMe).toBe(true)
    expect(views([requested], 'carol')[0]?.needsMe).toBe(false)
    const alreadyApproved = github({
      author: 'alice',
      prs: [pull({ requestedReviewers: ['bob'], reviews: [review('bob', 'approved')] })],
    })
    // 一旦当前 head 被批准就进入待结票，所以仍然需要我处理。
    expect(views([alreadyApproved], 'bob')[0]?.needsMe).toBe(true)
  })

  it('普通实现中与其他阶段不需要我处理', () => {
    const started = github({ assignees: ['bob'] })
    expect(views([started], 'bob')[0]?.needsMe).toBe(false)
    const requestedOnDraft = github({
      prs: [pull({ isDraft: true, requestedReviewers: ['bob'] })],
    })
    expect(views([requestedOnDraft], 'bob')[0]?.needsMe).toBe(false)
  })
})
