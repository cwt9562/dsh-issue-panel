/** 环境检查只查会阻塞流程的核心项：工单后端、初始化文档、flow-* 技能。 */
import { access } from 'node:fs/promises'
import { join } from 'node:path'

import type { CommandRunner } from '../core/command.ts'
import { resolveGiteaConnection } from '../adapters/gitea/connection.ts'
import type { GiteaFetch } from '../adapters/gitea/http.ts'
import { probeGitea } from '../adapters/gitea/read.ts'
import {
  FLOW_SKILL_NAMES,
  SETUP_DOCS,
  type EnvCheckItem,
  type EnvCheckReport,
} from '../protocol/workflow.ts'
import { detectBackend } from './snapshot.ts'

export interface EnvCheckDeps {
  readonly run: CommandRunner
  readonly workspaceRoot: string
  readonly listSkills: (() => Promise<readonly string[]>) | undefined
  readonly fetchGitea?: GiteaFetch
}

export async function runEnvCheck(deps: EnvCheckDeps): Promise<EnvCheckReport> {
  const checks: EnvCheckItem[] = []
  checks.push(await checked('backend', '工单后端', () => checkBackend(deps)))
  checks.push(await checked('setup-docs', '/flow-setup 文档', () => checkDocs(deps.workspaceRoot)))
  checks.push(await checked('flow-skills', 'flow-* 技能', () => checkSkills(deps.listSkills)))
  return { checks }
}

async function checkBackend(deps: EnvCheckDeps): Promise<Omit<EnvCheckItem, 'id' | 'label'>> {
  const backend = await detectBackend(deps.run, deps.workspaceRoot)
  if (backend.kind === 'local') {
    return { status: 'pass', detail: '本地 Markdown（.scratch）', remedy: null }
  }
  if (backend.kind === 'gitea') return checkGiteaBackend(deps)
  if (backend.kind === 'unsupported') {
    return {
      status: 'fail',
      detail: `检测到 ${backend.declared ?? '不支持的工单后端'}（docs/agents/issue-tracker.md）；Issue Flow 目前支持 GitHub、Gitea 与本地 Markdown。`,
      remedy: '保留现有 tracker 文档；Issue Flow 尚未支持这个后端，未修改仓库文件。',
    }
  }
  try {
    const output = await deps.run('gh', ['repo', 'view', '--json', 'nameWithOwner'], {
      cwd: deps.workspaceRoot,
    })
    const repo = /"nameWithOwner"\s*:\s*"([^"]+)"/.exec(output.stdout)?.[1] ?? 'GitHub'
    return { status: 'pass', detail: `GitHub · ${repo}`, remedy: null }
  } catch (error) {
    return {
      status: 'fail',
      detail: `GitHub 不可用：${messageOf(error)}`,
      remedy: '确认 gh 已安装并登录（gh auth login），且当前仓库可访问。',
    }
  }
}

async function checkGiteaBackend(deps: EnvCheckDeps): Promise<Omit<EnvCheckItem, 'id' | 'label'>> {
  try {
    const connection = await resolveGiteaConnection(deps.run, deps.workspaceRoot)
    const repo = await probeGitea(connection, deps.fetchGitea ?? fetch)
    return { status: 'pass', detail: `Gitea · ${repo}`, remedy: null }
  } catch (error) {
    return {
      status: 'fail',
      detail: `Gitea 不可用：${messageOf(error)}`,
      remedy: '确认 tea 已登录（tea login add）或设置了 GITEA_TOKEN，且当前仓库可访问。',
    }
  }
}

async function checkDocs(workspaceRoot: string): Promise<Omit<EnvCheckItem, 'id' | 'label'>> {
  const missing: string[] = []
  for (const doc of SETUP_DOCS) {
    try {
      await access(join(workspaceRoot, doc))
    } catch {
      missing.push(doc)
    }
  }
  if (missing.length === 0) {
    return { status: 'pass', detail: `${String(SETUP_DOCS.length)} 份文档都在`, remedy: null }
  }
  return {
    status: 'fail',
    detail: `缺少：${missing.join('、')}`,
    remedy: '在会话里运行 /flow-setup，初始化本仓库的流程文档。',
  }
}

async function checkSkills(
  listSkills: (() => Promise<readonly string[]>) | undefined,
): Promise<Omit<EnvCheckItem, 'id' | 'label'>> {
  if (listSkills === undefined) {
    return {
      status: 'fail',
      detail: 'DSH skills 服务不可用',
      remedy: '确认 Issue Flow 插件已启用并重新加载。',
    }
  }
  try {
    const names = new Set(await listSkills())
    const missing = FLOW_SKILL_NAMES.filter((name) => !names.has(name))
    if (missing.length === 0) {
      return {
        status: 'pass',
        detail: `${String(FLOW_SKILL_NAMES.length)} 个 flow-* 技能已装载`,
        remedy: null,
      }
    }
    return {
      status: 'fail',
      detail: `缺少：${missing.join('、')}`,
      remedy: '重新加载 Issue Flow 插件（或重启 DSH）。',
    }
  } catch (error) {
    return { status: 'fail', detail: `读取技能清单失败：${messageOf(error)}`, remedy: null }
  }
}

async function checked(
  id: string,
  label: string,
  check: () => Promise<Omit<EnvCheckItem, 'id' | 'label'>>,
): Promise<EnvCheckItem> {
  try {
    return { id, label, ...(await check()) }
  } catch (error) {
    return { id, label, status: 'fail', detail: messageOf(error), remedy: null }
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
