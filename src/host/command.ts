/** 通过 DSH subprocess 服务执行命令：解析可执行文件、超时、收集输出与报错。 */
import {
  CommandError,
  type CommandOptions,
  type CommandOutput,
  type CommandRunner,
} from '../core/command.ts'
import type { SubprocessLike } from './dsh-types.ts'

const COMMAND_TIMEOUT_MS = 30_000
const GRACE_MS = 5_000
const STDOUT_LIMIT_BYTES = 8 * 1024 * 1024
const STDERR_LIMIT_BYTES = 256 * 1024

export function createCommandRunner(subprocess: SubprocessLike): CommandRunner {
  return async (command, args, options) => runOnce(subprocess, command, args, options)
}

async function runOnce(
  subprocess: SubprocessLike,
  command: string,
  args: readonly string[],
  options: CommandOptions | undefined,
): Promise<CommandOutput> {
  let executable: string
  try {
    executable = await subprocess.resolveExecutable(command)
  } catch {
    throw new CommandError(command, `找不到可执行文件：${command}`, '', null)
  }

  const abort = new AbortController()
  const timeout = setTimeout(() => {
    abort.abort()
  }, COMMAND_TIMEOUT_MS)
  try {
    const handle = subprocess.spawn({
      argv: [executable, ...args],
      cwd: options?.cwd ?? process.cwd(),
      stdio: {
        stdin: 'ignore',
        stdout: { maxBytes: STDOUT_LIMIT_BYTES },
        stderr: { maxBytes: STDERR_LIMIT_BYTES },
      },
      graceMs: GRACE_MS,
      signal: abort.signal,
      env: {
        ...(options?.env ?? {}),
        GH_PROMPT_DISABLED: '1',
        GH_NO_UPDATE_NOTIFIER: '1',
        NO_COLOR: '1',
      },
    })
    const outcome = await handle.done
    const stdout = handle.collected.stdout?.readFrom(0).text ?? ''
    const stderr = handle.collected.stderr?.readFrom(0).text ?? ''
    if (outcome.exitCode !== 0) {
      const detail = stderr.trim().length > 0 ? stderr.trim().slice(0, 800) : '没有 stderr 输出'
      throw new CommandError(
        command,
        `${command} 命令失败（退出码 ${String(outcome.exitCode ?? 'signal')}）：${detail}`,
        stderr,
        outcome.exitCode,
      )
    }
    return { stdout, stderr }
  } finally {
    clearTimeout(timeout)
  }
}
