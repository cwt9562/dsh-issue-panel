/** Gitea 连接：解析 git remote，并读取 GITEA_TOKEN 或 tea CLI 的登录令牌。 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

import type { CommandRunner } from '../../core/command.ts'

export interface GiteaRemote {
  readonly webBase: string
  readonly apiBase: string
  readonly owner: string
  readonly name: string
}

export interface GiteaConnection extends GiteaRemote {
  readonly token: string
}

export interface TeaLogin {
  readonly name: string
  readonly url: string | null
  readonly token: string
  readonly default: boolean
  readonly sshHost: string | null
}

/** 解析 HTTPS、ssh:// 或 scp 风格的 Gitea remote；只接受 owner/repo 两段路径。 */
export function parseGiteaRemote(remoteInput: string): GiteaRemote {
  const remote = remoteInput.trim()
  let webBase: string
  let path: string
  if (remote.includes('://')) {
    const url = parseUrl(remote)
    if (!['http:', 'https:', 'ssh:'].includes(url.protocol) || url.host.length === 0) {
      throw invalidRemote()
    }
    webBase =
      url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : `https://${url.host}`
    path = url.pathname
  } else {
    if (/^[A-Za-z]:[\\/]/.test(remote)) throw invalidRemote()
    const match = /^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/.exec(remote)
    const host = match?.[1]
    const tail = match?.[2]
    if (host === undefined || tail === undefined) throw invalidRemote()
    webBase = `https://${host}`
    path = tail
  }

  const segments = path.replace(/^\/+|\/+$/g, '').split('/')
  const rawOwner = segments[0]
  const rawName = segments[1]
  if (segments.length !== 2 || rawOwner === undefined || rawName === undefined) {
    throw invalidRemote()
  }
  const name = rawName.replace(/\.git$/i, '')
  if (rawOwner.length === 0 || name.length === 0) throw invalidRemote()
  return {
    webBase,
    apiBase: `${webBase}/api/v1`,
    owner: decodeURIComponent(rawOwner),
    name: decodeURIComponent(name),
  }
}

function parseUrl(remote: string): URL {
  try {
    return new URL(remote)
  } catch {
    throw invalidRemote()
  }
}

function invalidRemote(): Error {
  return new Error('无法从 git remote 识别 Gitea 仓库地址（需要 owner/repo）')
}

/** 逐行读取 tea 配置里 `logins:` 下的条目；只关注连接需要的字段。 */
export function parseTeaConfig(text: string): TeaLogin[] {
  const logins: TeaLogin[] = []
  let inLogins = false
  let current: Record<string, string> | undefined
  const flush = (): void => {
    if (current !== undefined) {
      const login = toLogin(current)
      if (login !== undefined) logins.push(login)
      current = undefined
    }
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line.length === 0 || line.startsWith('#')) continue
    const indent = rawLine.length - rawLine.trimStart().length
    if (indent === 0) {
      flush()
      inLogins = line === 'logins:'
      continue
    }
    if (!inLogins) continue
    if (line.startsWith('-')) {
      flush()
      current = {}
      parsePair(line.slice(1), current)
    } else if (current !== undefined) {
      parsePair(line, current)
    }
  }
  flush()
  return logins
}

function parsePair(line: string, target: Record<string, string>): void {
  const separator = line.indexOf(':')
  if (separator < 0) return
  const key = line.slice(0, separator).trim()
  if (key.length === 0) return
  target[key] = unquote(line.slice(separator + 1))
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length >= 2) {
    const first = trimmed[0]
    const last = trimmed[trimmed.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return trimmed.slice(1, -1)
    }
  }
  return trimmed
}

function toLogin(fields: Readonly<Record<string, string>>): TeaLogin | undefined {
  const { name, token } = fields
  if (name === undefined || name.length === 0 || token === undefined || token.length === 0) {
    return undefined
  }
  return {
    name,
    token,
    url: fields.url ?? null,
    default: fields.default === 'true',
    sshHost: fields.ssh_host ?? null,
  }
}

/** 优先匹配 remote 主机，其次 default 登录，最后第一条。 */
export function selectTeaToken(logins: readonly TeaLogin[], webBase: string): string | null {
  let host: string | null = null
  try {
    host = new URL(webBase).host.toLowerCase()
  } catch {
    host = null
  }
  const matched = logins.find((login) => {
    if (login.url === null) return false
    try {
      return new URL(login.url).host.toLowerCase() === host
    } catch {
      return false
    }
  })
  const selected = matched ?? logins.find((login) => login.default) ?? logins[0]
  return selected?.token ?? null
}

/** tea 配置候选路径，按优先级排列；Windows 先看 LOCALAPPDATA。 */
export function teaConfigCandidates(
  env: Readonly<Record<string, string | undefined>>,
  platform: string,
  home: string,
): string[] {
  const paths: string[] = []
  if (platform === 'win32' && env.LOCALAPPDATA !== undefined) {
    paths.push(join(env.LOCALAPPDATA, 'tea', 'config.yml'))
  }
  if (env.XDG_CONFIG_HOME !== undefined) {
    paths.push(join(env.XDG_CONFIG_HOME, 'tea', 'config.yml'))
  }
  paths.push(join(home, '.config', 'tea', 'config.yml'), join(home, '.tea', 'config.yml'))
  return [...new Set(paths)]
}

/** 读取 Gitea token；只返回内存里的值，不写日志。 */
export async function readGiteaToken(
  webBase: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: string = process.platform,
  home: string = homedir(),
): Promise<string | undefined> {
  const fromEnv = env.GITEA_TOKEN?.trim()
  if (fromEnv !== undefined && fromEnv.length > 0) return fromEnv
  for (const file of teaConfigCandidates(env, platform, home)) {
    const text = await readFile(file, 'utf8').catch(() => undefined)
    if (text === undefined) continue
    const token = selectTeaToken(parseTeaConfig(text), webBase)
    if (token !== null) return token
  }
  return undefined
}

/** 从当前仓库的 origin 和本机凭据解析一个可用的 Gitea 连接。 */
export async function resolveGiteaConnection(
  run: CommandRunner,
  workspaceRoot: string,
): Promise<GiteaConnection> {
  let remoteText: string
  try {
    const output = await run('git', ['config', '--get', 'remote.origin.url'], {
      cwd: workspaceRoot,
    })
    remoteText = output.stdout.trim()
  } catch {
    throw new Error('读取 git remote 失败；Gitea 后端需要 origin 指向一个 Gitea 仓库')
  }
  if (remoteText.length === 0) throw invalidRemote()
  const remote = parseGiteaRemote(remoteText)
  const token = await readGiteaToken(remote.webBase)
  if (token === undefined) {
    throw new Error('找不到 Gitea 令牌：请先 tea login add 登录，或设置 GITEA_TOKEN。')
  }
  return { ...remote, token }
}
