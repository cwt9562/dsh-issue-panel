/** 本地 Markdown 工单的写操作：追加验收记录、把 Status 改成 resolved。 */
import { readFile, writeFile } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'

import { appendAcceptanceRecord, setLocalStatus } from '../../core/local-records.ts'

/** 把 local:<相对路径> 还原为工作区内绝对路径，拒绝跳出工作区。 */
export function localFilePath(workspaceRoot: string, itemKey: string): string {
  if (!itemKey.startsWith('local:')) throw new Error('不是本地工单')
  const rel = itemKey.slice('local:'.length)
  const root = resolve(workspaceRoot)
  const absolute = resolve(root, ...rel.split('/'))
  if (relative(root, absolute).startsWith(`..${sep}`) || relative(root, absolute) === '..') {
    throw new Error('本地工单路径越出工作区')
  }
  return absolute
}

export async function appendLocalAcceptance(
  workspaceRoot: string,
  itemKey: string,
  input: {
    readonly at: string
    readonly verdict: 'accepted' | 'rejected'
    readonly by?: string
    readonly note?: string
  },
): Promise<void> {
  const file = localFilePath(workspaceRoot, itemKey)
  const body = await readFile(file, 'utf8')
  await writeFile(file, appendAcceptanceRecord(body, input), 'utf8')
}

export async function resolveLocalTicket(workspaceRoot: string, itemKey: string): Promise<void> {
  const file = localFilePath(workspaceRoot, itemKey)
  const body = await readFile(file, 'utf8')
  await writeFile(file, setLocalStatus(body, 'resolved'), 'utf8')
}
