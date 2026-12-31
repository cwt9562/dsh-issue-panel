/**
 * DIP 的 Host 入口。Cordis 以具名 name / inject / apply 加载本模块。
 * 组装：注册 flow-* 运行时技能、挂 RPC（快照、环境检查、直接写操作）。
 */
import { PLUGIN_NAME, RPC_PATH } from '../protocol/workflow.ts'
import { createCommandRunner } from './command.ts'
import { Config } from './config.ts'
import {
  readConnection,
  readSkillRegistry,
  readStorageDomain,
  readSubprocess,
  type DshContext,
} from './dsh-types.ts'
import { createRpcFetchHandler, createRpcHandler } from './rpc.ts'
import { readSessionProjections, registerNextStepsProjection } from './next-steps.ts'
import { registerFlowSkills } from './skills/index.ts'
import { createSnapshotCache } from './snapshot-cache.ts'
import { createDshSnapshotPersistence } from './snapshot-persistence.ts'
import { loadSnapshot } from './snapshot.ts'

export const name = PLUGIN_NAME
export const inject: string[] = ['subprocess']
export { Config }

export function apply(rawCtx: unknown, rawConfig: unknown = {}): void {
  const ctx = rawCtx as DshContext
  const { autoWorktree } = Config.parse(rawConfig ?? {})
  const logger = ctx.logger(PLUGIN_NAME)
  const subprocess = readSubprocess(ctx.get('subprocess'))
  if (subprocess === undefined) {
    logger.error('%s', 'subprocess 服务不可用，DIP 未挂载。')
    return
  }
  const run = createCommandRunner(subprocess)
  const snapshots = createSnapshotCache({
    loadLive: (workspaceRoot) => loadSnapshot(run, workspaceRoot),
  })

  ctx.inject(['skills'], (scope) => {
    const registry = readSkillRegistry(scope.get('skills'))
    if (registry === undefined) {
      logger.warn('%s', 'skills 服务不可用，flow-* 技能未注册。')
      return
    }
    scope.effect(
      () => registerFlowSkills(registry, logger, { autoWorktree }),
      `${PLUGIN_NAME}: skills`,
    )
  })

  ctx.inject(['connection'], (scope) => {
    const connection = readConnection(scope.get('connection'))
    if (connection === undefined) {
      logger.warn('%s', 'connection 服务不可用，DIP RPC 未注册。')
      return
    }
    let dispose: () => Promise<void>
    try {
      dispose = connection.fetch.register({
        path: RPC_PATH,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: createRpcFetchHandler(createRpcHandler(scope, run, snapshots)),
      })
    } catch (error) {
      logger.error(
        '%s %s',
        'DIP RPC 注册失败：',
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
    logger.info('%s %s', 'DIP RPC 已注册：', RPC_PATH)
  })

  ctx.inject(['storageDomain'], (scope) => {
    const storageDomain = readStorageDomain(scope.get('storageDomain'))
    if (storageDomain === undefined) return
    const persistence = createDshSnapshotPersistence(storageDomain)
    snapshots.setPersistence(persistence)
    scope.effect(
      () => () => {
        snapshots.setPersistence(undefined)
        void persistence.close()
      },
      `${PLUGIN_NAME}: snapshot cache`,
    )
  })

  ctx.inject(['sessionProjections'], (scope) => {
    const projections = readSessionProjections(scope.get('sessionProjections'))
    if (projections === undefined) {
      logger.warn('%s', 'sessionProjections 服务不可用，下一步建议投影未注册。')
      return
    }
    registerNextStepsProjection(projections, logger)
  })
}
