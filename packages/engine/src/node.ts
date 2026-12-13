import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import type { Transport } from './index'

/** An engine binary run as a child process, such as `stockfish`. Node only. */
export function nodeTransport(command: string, args: readonly string[] = []): Transport {
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'ignore'] })
  // Writing to a dead engine fails here too; the exit handler already reports it.
  child.stdin.on('error', () => undefined)
  return {
    send: line => void child.stdin.write(`${line}\n`),
    listen(onLine, onExit) {
      createInterface({ input: child.stdout }).on('line', onLine)
      child.on('error', onExit)
      child.on('exit', code => onExit(new Error(`engine exited with code ${code}`)))
    },
    terminate: () => void child.kill(),
  }
}
