/** 树形布局的纯函数：父子建树、循环降级、展开折叠。 */
import type { IssueView } from '../protocol/workflow.ts'

export interface IssueNode {
  readonly item: IssueView
  readonly children: IssueNode[]
}

export interface TreeRow {
  readonly item: IssueView
  readonly depth: number
  readonly childCount: number
  readonly expanded: boolean
}

export function buildForest(items: readonly IssueView[]): IssueNode[] {
  const keys = new Set(items.map((item) => item.key))
  const byKey = new Map(items.map((item) => [item.key, item]))
  const cyclic = new Set<string>()
  for (const item of items) {
    if (isCyclic(item.key, byKey, keys)) cyclic.add(item.key)
  }
  const nodes = new Map(items.map((item) => [item.key, { item, children: [] as IssueNode[] }]))
  const roots: IssueNode[] = []
  for (const item of items) {
    const node = nodes.get(item.key)
    if (node === undefined) continue
    const parent = item.parent
    const parentNode =
      parent !== null && !cyclic.has(item.key) && keys.has(parent) ? nodes.get(parent) : undefined
    if (parentNode === undefined || parentNode === node) roots.push(node)
    else parentNode.children.push(node)
  }
  return roots
}

export function visibleTreeRows(
  roots: readonly IssueNode[],
  collapsed: ReadonlySet<string>,
): TreeRow[] {
  const rows: TreeRow[] = []
  const visit = (node: IssueNode, depth: number, seen: Set<string>): void => {
    if (seen.has(node.item.key)) return
    seen.add(node.item.key)
    const expanded = !collapsed.has(node.item.key)
    rows.push({ item: node.item, depth, childCount: node.children.length, expanded })
    if (!expanded) return
    for (const child of node.children) visit(child, depth + 1, seen)
  }
  for (const root of roots) visit(root, 0, new Set())
  return rows
}

function isCyclic(
  start: string,
  byKey: ReadonlyMap<string, IssueView>,
  keys: ReadonlySet<string>,
): boolean {
  const seen = new Set<string>()
  let current = start
  for (let depth = 0; depth < 1000; depth += 1) {
    if (seen.has(current)) return true
    seen.add(current)
    const item = byKey.get(current)
    const parent = item?.parent ?? null
    if (parent === null || parent === current || !keys.has(parent)) return false
    current = parent
  }
  return false
}

/** 递归收集当前树行里可见的父票 key；供“展开全部”之类的使用。 */
export function allNodeKeys(roots: readonly IssueNode[]): string[] {
  const result: string[] = []
  const walk = (node: IssueNode): void => {
    result.push(node.item.key)
    for (const child of node.children) walk(child)
  }
  for (const root of roots) walk(root)
  return result
}
