import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { CommandRunner } from '../core/command.ts'
import type { GiteaFetch } from '../adapters/gitea/http.ts'
import { FLOW_SKILL_NAMES } from '../protocol/workflow.ts'
import { runEnvCheck } from './env-check.ts'

const tempDirs: string[] = []

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 20 })
  }
})

describe('runEnvCheck', () => {
  it('把 GitLab 声明报告为不支持的后端，而不是回退成本地', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-env-'))
    tempDirs.push(root)
    const file = join(root, 'docs', 'agents', 'issue-tracker.md')
    await mkdir(join(root, 'docs', 'agents'), { recursive: true })
    await writeFile(file, '# Issue tracker：GitLab\n', 'utf8')
    const run: CommandRunner = () => Promise.reject(new Error('gh unavailable'))
    const report = await runEnvCheck({
      run,
      workspaceRoot: root,
      listSkills: () => Promise.resolve([...FLOW_SKILL_NAMES]),
    })

    const backend = report.checks.find((check) => check.id === 'backend')
    expect(backend).toMatchObject({ status: 'fail' })
    expect(backend?.detail).toContain('GitLab')
    expect(backend?.detail).toContain('目前支持 GitHub、Gitea 与本地 Markdown')
    expect(backend?.remedy).toContain('未修改仓库文件')
  })

  it('Gitea 声明会解析 remote、使用令牌并验证仓库访问', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-issue-panel-env-gitea-'))
    tempDirs.push(root)
    const file = join(root, 'docs', 'agents', 'issue-tracker.md')
    await mkdir(join(root, 'docs', 'agents'), { recursive: true })
    await writeFile(file, '# Issue tracker: Gitea\n', 'utf8')
    const previousToken = process.env.GITEA_TOKEN
    process.env.GITEA_TOKEN = 'test-token'
    try {
      const run: CommandRunner = (command, args) => {
        if (command === 'git' && args[0] === 'config') {
          return Promise.resolve({
            stdout: 'https://gitea.example/owner/repo.git\n',
            stderr: '',
          })
        }
        return Promise.reject(new Error(`unexpected command: ${command} ${args.join(' ')}`))
      }
      const requests: { readonly url: string; readonly auth: string | null }[] = []
      const fetchGitea: GiteaFetch = (input, init) => {
        requests.push({ url: input, auth: new Headers(init?.headers).get('authorization') })
        return Promise.resolve(
          new Response(JSON.stringify({ full_name: 'owner/repo' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        )
      }
      const report = await runEnvCheck({
        run,
        workspaceRoot: root,
        listSkills: () => Promise.resolve([...FLOW_SKILL_NAMES]),
        fetchGitea,
      })

      const backend = report.checks.find((check) => check.id === 'backend')
      expect(backend).toMatchObject({ status: 'pass', detail: 'Gitea · owner/repo' })
      expect(requests).toEqual([
        { url: 'https://gitea.example/api/v1/repos/owner/repo', auth: 'token test-token' },
      ])
    } finally {
      if (previousToken === undefined) delete process.env.GITEA_TOKEN
      else process.env.GITEA_TOKEN = previousToken
    }
  })
})
