import { describe, expect, it } from 'vitest'

import {
  appendAcceptanceRecord,
  parseLocalRecords,
  readLocalStatus,
  setLocalStatus,
} from './local-records.ts'

describe('parseLocalRecords', () => {
  it('解析中文标题和字段，并按时间排序', () => {
    const markdown = [
      '# 01 登录修复',
      '',
      'Status: ready-for-agent',
      '',
      '## 验收',
      '- 时间：2026-01-03T10:00:00+08:00',
      '- 结论：通过',
      '- 谁：小美',
      '- 备注：可以合并',
      '',
      '## 交付',
      '- 时间：2026-01-02T10:00:00+08:00',
      '- 谁：阿明',
      '- 改动：`src/a.ts`, src/b.ts；README.md',
      '- 证据：.scratch/login/01.png，logs/test.txt',
      '- 备注：已跑全部检查',
      '',
    ].join('\n')

    expect(parseLocalRecords(markdown)).toEqual([
      {
        kind: 'handoff',
        at: '2026-01-02T10:00:00+08:00',
        changed: ['src/a.ts', 'src/b.ts', 'README.md'],
        evidence: ['.scratch/login/01.png', 'logs/test.txt'],
        verdict: null,
        by: '阿明',
        note: '已跑全部检查',
      },
      {
        kind: 'acceptance',
        at: '2026-01-03T10:00:00+08:00',
        changed: [],
        evidence: [],
        verdict: 'accepted',
        by: '小美',
        note: '可以合并',
      },
    ])
  })

  it('英文标题和字段同样识别，标题大小写与三级标题不敏感', () => {
    const markdown = [
      '## HANDOFF',
      '- At: 2026-01-01T00:00:00Z',
      '- Changed: a.ts; b.ts',
      '- Evidence: logs/a.txt, shot.png',
      '- By: alice',
      '- Note: ready for review',
      '',
      '### acceptance',
      '- Time: 2026-01-02T00:00:00Z',
      '- Verdict: REJECTED',
      '- By: bob',
      '',
    ].join('\n')

    const [handoff, acceptance] = parseLocalRecords(markdown)
    expect(handoff).toMatchObject({
      kind: 'handoff',
      at: '2026-01-01T00:00:00Z',
      changed: ['a.ts', 'b.ts'],
      evidence: ['logs/a.txt', 'shot.png'],
      by: 'alice',
      note: 'ready for review',
    })
    expect(acceptance).toMatchObject({
      kind: 'acceptance',
      at: '2026-01-02T00:00:00Z',
      verdict: 'rejected',
      by: 'bob',
      note: null,
    })
  })

  it.each(['通过', '接受', 'accepted', 'ACCEPT', 'approved', 'approve', 'pass'])(
    '验收结论 %s 视为通过',
    (word) => {
      const records = parseLocalRecords(`## 验收\n- 时间：2026-01-01T00:00:00Z\n- 结论：${word}\n`)
      expect(records[0]?.verdict).toBe('accepted')
    },
  )

  it.each(['打回', '拒绝', 'rejected', 'REJECT', 'changes-requested', 'request-changes'])(
    '验收结论 %s 视为打回',
    (word) => {
      const records = parseLocalRecords(
        `## Acceptance\n- Time: 2026-01-01T00:00:00Z\n- Verdict: ${word}\n`,
      )
      expect(records[0]?.verdict).toBe('rejected')
    },
  )

  it('其他验收结论不被采纳，也不会当成通过的记录', () => {
    const markdown = [
      '## 验收',
      '- 时间：2026-01-01T00:00:00Z',
      '- 结论：再想想',
      '## 验收',
      '- 时间：2026-01-02T00:00:00Z',
      '',
      '## 交付',
      '- 时间：2026-01-03T00:00:00Z',
    ].join('\n')
    expect(parseLocalRecords(markdown)).toHaveLength(1)
    expect(parseLocalRecords(markdown)[0]?.kind).toBe('handoff')
  })

  it('跳过缺时间、坏时间、缺结论或标题不是记录的段落', () => {
    const markdown = [
      '- 时间：2026-01-01T00:00:00Z',
      '## 其他',
      '- 时间：2026-01-01T00:00:00Z',
      '## 交付',
      '- 改动：a.ts',
      '## 交付',
      '- 时间：不是时间',
      '- 改动：b.ts',
      '## 交付',
      '- 时间：2026-01-02T00:00:00Z',
      '## 验收',
      '- 时间：2026-01-03T00:00:00Z',
      '- 结论：通过',
      '',
    ].join('\n')

    expect(parseLocalRecords(markdown)).toEqual([
      expect.objectContaining({
        kind: 'handoff',
        at: '2026-01-02T00:00:00Z',
        changed: [],
        evidence: [],
      }),
      expect.objectContaining({
        kind: 'acceptance',
        at: '2026-01-03T00:00:00Z',
        verdict: 'accepted',
      }),
    ])
  })

  it('同名字段只取第一个，空字段被跳过，其他标题会结束记录段', () => {
    const markdown = [
      '## 交付',
      '- 时间：2026-01-01T00:00:00Z',
      '- 时间：2026-02-01T00:00:00Z',
      '- 改动：first.ts',
      '- 改动：second.ts',
      '- 备注：',
      '- 谁：   ',
      '- 证据：',
      '这一行不是字段',
      '## 其他',
      '- 证据：after-heading.png',
      '',
    ].join('\n')

    const [record] = parseLocalRecords(markdown)
    expect(record).toEqual({
      kind: 'handoff',
      at: '2026-01-01T00:00:00Z',
      changed: ['first.ts'],
      evidence: [],
      verdict: null,
      by: null,
      note: null,
    })
  })

  it('记录标题为四级及以下不识别', () => {
    const markdown = '#### 交付\n- 时间：2026-01-01T00:00:00Z\n'
    expect(parseLocalRecords(markdown)).toEqual([])
  })

  it('空列表、尾部分号和只有反引号的列表项被清理', () => {
    const markdown = [
      '## Handoff',
      '- Time: 2026-01-01T00:00:00Z',
      '- Changed: ; ； , ，',
      '- Evidence: ``file with space.txt``，````',
      '',
    ].join('\n')
    const [record] = parseLocalRecords(markdown)
    expect(record?.changed).toEqual([])
    expect(record?.evidence).toEqual(['file with space.txt'])
  })
})

describe('appendAcceptanceRecord', () => {
  it('追加中文验收记录，保留已有内容并清理尾部空白', () => {
    const before =
      '# 01 登录\n\nStatus: ready-for-agent\n\n## 交付\n- 时间：2026-01-01T00:00:00Z\n\n'
    const after = appendAcceptanceRecord(before, {
      at: '2026-01-02T00:00:00Z',
      verdict: 'accepted',
      by: '小美',
      note: '第一行\n第二行  ',
    })

    expect(after).toBe(
      [
        '# 01 登录',
        '',
        'Status: ready-for-agent',
        '',
        '## 交付',
        '- 时间：2026-01-01T00:00:00Z',
        '',
        '## 验收',
        '',
        '- 时间：2026-01-02T00:00:00Z',
        '- 结论：通过',
        '- 谁：小美',
        '- 备注：第一行 第二行',
        '',
      ].join('\n'),
    )
  })

  it('打回记录写“打回”，空白的可选字段不写', () => {
    const after = appendAcceptanceRecord('# 票', {
      at: '2026-01-02T00:00:00Z',
      verdict: 'rejected',
      by: '   ',
      note: '  ',
    })
    expect(after).toContain('## 验收\n\n- 时间：2026-01-02T00:00:00Z\n- 结论：打回\n')
    expect(after).not.toContain('- 谁：')
    expect(after).not.toContain('- 备注：')
    expect(parseLocalRecords(after)).toEqual([
      expect.objectContaining({
        kind: 'acceptance',
        verdict: 'rejected',
        at: '2026-01-02T00:00:00Z',
        by: null,
        note: null,
      }),
    ])
  })

  it('空文档也能追加', () => {
    const after = appendAcceptanceRecord('', {
      at: '2026-01-01T00:00:00Z',
      verdict: 'accepted',
    })
    expect(after).toBe('\n\n## 验收\n\n- 时间：2026-01-01T00:00:00Z\n- 结论：通过\n')
  })
})

describe('readLocalStatus / setLocalStatus', () => {
  it.each([
    ['Status: needs-info', 'needs-info'],
    ['**Status:** ready-for-agent', 'ready-for-agent'],
    ['**Status**: ready-for-human', 'ready-for-human'],
    ['  status :  resolved  ', 'resolved'],
  ])('读取 Status：%s', (markdown, expected) => {
    expect(readLocalStatus(markdown)).toBe(expected)
  })

  it('没有 Status 行或值为空时返回 null', () => {
    expect(readLocalStatus('# 标题')).toBeNull()
    expect(readLocalStatus('Status:   ')).toBeNull()
    expect(readLocalStatus('Status: ** ')).toBeNull()
  })

  it('只读第一条 Status', () => {
    expect(readLocalStatus('Status: needs-info\nStatus: resolved')).toBe('needs-info')
  })

  it.each([
    ['Status: needs-triage', 'Status: resolved'],
    ['**Status:** needs-triage', '**Status:** resolved'],
    ['**Status**: needs-triage', '**Status**: resolved'],
  ])('替换已有的 Status 行：%s', (input, expected) => {
    expect(setLocalStatus(input, 'resolved')).toBe(expected)
  })

  it('没有 Status 行时插在第一个一级标题之后', () => {
    expect(setLocalStatus('# 01 标题\n\n正文', 'resolved')).toBe(
      '# 01 标题\n\nStatus: resolved\n\n正文',
    )
  })

  it('没有一级标题时补在文档最前面', () => {
    expect(setLocalStatus('正文\n更多', 'resolved')).toBe('Status: resolved\n\n正文\n更多')
    expect(setLocalStatus('', 'resolved')).toBe('Status: resolved\n\n')
  })

  it('保留其他行与换行风格', () => {
    expect(setLocalStatus('# T\r\n\r\nStatus: ready\r\n正文', 'resolved')).toBe(
      '# T\r\n\r\nStatus: resolved\r\n正文',
    )
  })
})
