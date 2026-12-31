/** DIP 插件配置：DSH Loader 以导出的 Config schema 校验行的 config 块。 */
import { z } from 'zod'

export const Config = z.object({
  autoWorktree: z.boolean().default(false),
})

export type Config = z.infer<typeof Config>
