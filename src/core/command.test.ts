import { describe, expect, it } from 'vitest'

import { CommandError } from './command.ts'

describe('CommandError', () => {
  it('保留命令、stderr、退出码与原始消息', () => {
    const error = new CommandError('gh', 'gh 命令失败', 'not logged in', 4)

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('CommandError')
    expect(error.message).toBe('gh 命令失败')
    expect(error.command).toBe('gh')
    expect(error.stderr).toBe('not logged in')
    expect(error.exitCode).toBe(4)
  })

  it('被信号终止时退出码可以为 null', () => {
    const error = new CommandError('git', 'killed', '', null)
    expect(error.exitCode).toBeNull()
  })
})
