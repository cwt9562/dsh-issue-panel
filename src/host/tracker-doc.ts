/** 读取工作区的工单后端声明文档；不存在或不可读时返回 undefined。 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { ISSUE_TRACKER_DOC } from '../protocol/workflow.ts'

export async function readTrackerDeclaration(workspaceRoot: string): Promise<string | undefined> {
  return readFile(join(workspaceRoot, ISSUE_TRACKER_DOC), 'utf8').catch(() => undefined)
}
