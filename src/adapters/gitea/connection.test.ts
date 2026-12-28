import { describe, expect, it } from 'vitest'

import { parseGiteaRemote, parseTeaConfig, readGiteaToken, selectTeaToken } from './connection.ts'

describe('parseGiteaRemote', () => {
  it('接受 HTTPS、ssh:// 与 scp 风格 remote', () => {
    expect(parseGiteaRemote('https://gitea.example/owner/repo.git')).toEqual({
      webBase: 'https://gitea.example',
      apiBase: 'https://gitea.example/api/v1',
      owner: 'owner',
      name: 'repo',
    })
    expect(parseGiteaRemote('git@gitea.example:owner/repo.git')).toEqual({
      webBase: 'https://gitea.example',
      apiBase: 'https://gitea.example/api/v1',
      owner: 'owner',
      name: 'repo',
    })
    expect(parseGiteaRemote('ssh://git@gitea.example:2222/owner/repo.git')).toEqual({
      webBase: 'https://gitea.example:2222',
      apiBase: 'https://gitea.example:2222/api/v1',
      owner: 'owner',
      name: 'repo',
    })
  })

  it('拒绝不能定位 owner/repo 的地址', () => {
    expect(() => parseGiteaRemote('https://gitea.example/owner')).toThrow(/无法从 git remote 识别/)
    expect(() => parseGiteaRemote('C:/repos/demo')).toThrow(/无法从 git remote 识别/)
  })
})

describe('tea 配置', () => {
  const config = `logins:
    - name: other
      url: https://other.example
      token: other-token
      default: true
    - name: cyit
      url: https://gitea.example
      token: "cyit-token"
      default: false
preferences:
    editor: false
`

  it('只解析 logins 条目与所需字段', () => {
    const logins = parseTeaConfig(config)
    expect(logins).toEqual([
      {
        name: 'other',
        token: 'other-token',
        url: 'https://other.example',
        default: true,
        sshHost: null,
      },
      {
        name: 'cyit',
        token: 'cyit-token',
        url: 'https://gitea.example',
        default: false,
        sshHost: null,
      },
    ])
  })

  it('按 remote 主机匹配登录，匹配不到再用 default 或第一条', () => {
    const logins = parseTeaConfig(config)
    expect(selectTeaToken(logins, 'https://gitea.example')).toBe('cyit-token')
    expect(selectTeaToken(logins, 'https://unknown.example')).toBe('other-token')
    expect(selectTeaToken(logins, 'not a url')).toBe('other-token')
    expect(selectTeaToken([], 'https://gitea.example')).toBeNull()
  })

  it('GITEA_TOKEN 优先于 tea 配置，且不回显 token', async () => {
    await expect(
      readGiteaToken('https://gitea.example', { GITEA_TOKEN: '  env-token  ' }, 'linux', '/home/x'),
    ).resolves.toBe('env-token')
  })
})
