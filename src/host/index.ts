/**
 * Issue Flow 的 Host 入口。Cordis 以具名 name / inject / apply 加载本模块。
 * 组装：注册 flow-* 运行时技能、挂 RPC（快照、环境检查、直接写操作）。
 */
import { PLUGIN_NAME, RPC_PATH } from '../protocol/workflow.ts'
import { createCommandRunner } from './command.ts'
import { readConnection, readSkillRegistry, readSubprocess, type DshContext } from './dsh-types.ts'
import { createRpcFetchHandler, createRpcHandler } from './rpc.ts'
import { registerFlowSkills } from './skills/index.ts'

export const name = PLUGIN_NAME
export const inject: string[] = ['subprocess']

export function apply(rawCtx: unknown): void {
  const ctx = rawCtx as DshContext
  const logger = ctx.logger(PLUGIN_NAME)
  const subprocess = readSubprocess(ctx.get('subprocess'))
  if (subprocess === undefined) {
    logger.error('%s', 'subprocess 服务不可用，Issue Flow 未挂载。')
    return
  }
  const run = createCommandRunner(subprocess)

  ctx.inject(['skills'], (scope) => {
    const registry = readSkillRegistry(scope.get('skills'))
    if (registry === undefined) {
      logger.warn('%s', 'skills 服务不可用，flow-* 技能未注册。')
      return
    }
    scope.effect(() => registerFlowSkills(registry, logger), `${PLUGIN_NAME}: skills`)
  })

  ctx.inject(['connection'], (scope) => {
    const connection = readConnection(scope.get('connection'))
    if (connection === undefined) {
      logger.warn('%s', 'connection 服务不可用，Issue Flow RPC 未注册。')
      return
    }
    let dispose: () => Promise<void>
    try {
      dispose = connection.fetch.register({
        path: RPC_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createRpcFetchHandler(createRpcHandler(scope, run)),
      })
    } catch (error) {
      logger.error(
        '%s %s',
        'Issue Flow RPC 注册失败：',
        error instanceof Error ? error.message : String(error),
      )
      return
    }
    scope.effect(
      () => () => {
        void dispose()
      },
      `${PLUGIN_NAME}: ${RPC_PATH}`,
    )
    logger.info('%s %s', 'Issue Flow RPC 已注册：', RPC_PATH)
  })
}
