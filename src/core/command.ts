/** 适配器需要的命令执行契约。Host 通过 DSH subprocess 服务提供实现。 */

export interface CommandOptions {
  readonly cwd?: string
  readonly env?: Readonly<Record<string, string>>
}

export interface CommandOutput {
  readonly stdout: string
  readonly stderr: string
}

export type CommandRunner = (
  command: string,
  args: readonly string[],
  options?: CommandOptions,
) => Promise<CommandOutput>

export class CommandError extends Error {
  readonly command: string
  readonly stderr: string
  readonly exitCode: number | null

  constructor(command: string, message: string, stderr: string, exitCode: number | null) {
    super(message)
    this.name = 'CommandError'
    this.command = command
    this.stderr = stderr
    this.exitCode = exitCode
  }
}
