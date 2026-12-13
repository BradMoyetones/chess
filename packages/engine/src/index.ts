import type { Evaluation } from '@chess-fw/core'

// Timers exist in every JS runtime; declared here so this entry needs neither DOM nor Node types.
declare function setTimeout(cb: () => void, ms: number): unknown
declare function clearTimeout(id: unknown): void

/** How the client talks to an engine process: a Web Worker, a child process, a socket… */
export interface Transport {
  send(line: string): void
  /** Starts delivering engine output, one line per call, and reports when the engine dies. */
  listen(onLine: (line: string) => void, onExit: (error: Error) => void): void
  terminate(): void
}

export type UciValue = string | number | boolean

export interface EngineConfig {
  /** UCI options sent after the handshake, such as `{ Threads: 2, Hash: 64 }`. */
  readonly options?: Readonly<Record<string, UciValue>>
  /** How long the engine may take to answer `uci`, `isready` or `stop`, in ms. Default 10000. */
  readonly timeout?: number
}

export interface SearchOptions {
  /** Starting position. Default: the standard start. */
  readonly fen?: string
  /** Moves played from `fen`, in UCI (`e2e4`, `e7e8q`). */
  readonly moves?: readonly string[]
  readonly depth?: number
  readonly movetime?: number
  readonly nodes?: number
  /** Clock times for `go`, so the engine manages its own time like a player. */
  readonly clock?: { readonly wtime: number; readonly btime: number; readonly winc?: number; readonly binc?: number }
  /** Best lines to report. Default 1. */
  readonly multiPv?: number
  /** Sends `stop` after this many ms; the search then resolves with what it has. */
  readonly timeout?: number
  /** Called on every engine update with the current best lines, best first. */
  readonly onInfo?: (lines: readonly Line[]) => void
}

export interface Line {
  readonly multiPv: number
  readonly depth: number
  /** From white's point of view, like every evaluation in @chess-fw. */
  readonly eval: Evaluation
  /** Principal variation in UCI. */
  readonly pv: readonly string[]
  readonly nodes?: number
  readonly nps?: number
  readonly time?: number
}

export interface SearchResult {
  /** Null when the side to move has no legal move. */
  readonly bestmove: string | null
  readonly ponder: string | null
  readonly lines: readonly Line[]
}

export interface Engine {
  /** Resolves with the engine's name once it answered the handshake. */
  readonly ready: Promise<{ readonly name: string | null }>
  /** Searches are queued: each one runs alone and gets its own `bestmove`. */
  search(options?: SearchOptions): Promise<SearchResult>
  /** Sends UCI options between searches, such as `{ 'Skill Level': 5 }`. */
  setOptions(options: Readonly<Record<string, UciValue>>): Promise<void>
  /** Stops the running search (it resolves with what it has) and rejects the queued ones. */
  stop(): void
  quit(): void
}

export type EngineErrorReason = 'exited' | 'timeout' | 'stopped' | 'quit'

export class EngineError extends Error {
  readonly reason: EngineErrorReason
  constructor(reason: EngineErrorReason, message: string = reason) {
    super(message)
    this.name = 'EngineError'
    this.reason = reason
  }
}

const number = (tokens: readonly string[], key: string): number | undefined => {
  const i = tokens.indexOf(key)
  return i < 0 ? undefined : Number(tokens[i + 1])
}

/** Parses a UCI `info` line with a score and a pv. `white`: white is to move in the searched position. */
export function parseInfo(line: string, white: boolean): Line | null {
  const t = line.split(/\s+/)
  const s = t.indexOf('score')
  const pv = t.indexOf('pv')
  // Bound scores are partial results of a re-search: skip them as GUIs do.
  if (t[0] !== 'info' || s < 0 || pv < 0 || t[s + 3] === 'lowerbound' || t[s + 3] === 'upperbound') return null
  const value = Number(t[s + 2]) * (white ? 1 : -1)
  const optional = { nodes: number(t, 'nodes'), nps: number(t, 'nps'), time: number(t, 'time') }
  return {
    multiPv: number(t, 'multipv') ?? 1,
    depth: number(t, 'depth') ?? 0,
    eval: t[s + 1] === 'mate' ? { mate: value } : { cp: value },
    pv: t.slice(pv + 1),
    ...Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== undefined)),
  }
}

const whiteToMove = (o: SearchOptions): boolean => ((o.fen?.split(' ')[1] ?? 'w') === 'w') === ((o.moves?.length ?? 0) % 2 === 0)

export function createEngine(transport: Transport, config: EngineConfig = {}): Engine {
  const limit = config.timeout ?? 10_000
  let dead: EngineError | null = null
  let waiter: { token: string; resolve: (line: string) => void; reject: (error: EngineError) => void; timer: unknown } | null = null
  let onInfo: ((line: string) => void) | null = null
  let searching = false
  let name: string | null = null
  let multiPv = 1
  let queue: Promise<unknown> = Promise.resolve()
  let generation = 0

  const fail = (error: EngineError) => {
    if (dead) return
    dead = error
    clearTimeout(waiter?.timer)
    waiter?.reject(error)
    waiter = null
    transport.terminate()
  }
  const arm = (ms: number) => setTimeout(() => fail(new EngineError('timeout', `engine did not answer in ${ms}ms`)), ms)

  transport.listen(
    raw => {
      const line = raw.trim()
      if (line.startsWith('id name ')) name = line.slice(8)
      if (line.startsWith('info ')) onInfo?.(line)
      if (waiter && (line === waiter.token || line.startsWith(`${waiter.token} `))) {
        const w = waiter
        waiter = null
        clearTimeout(w.timer)
        w.resolve(line)
      }
    },
    error => fail(new EngineError('exited', error.message)),
  )

  // The waiter is set before the command goes out, so a synchronous answer is not missed.
  const ask = (command: string, token: string, timed = true) => {
    if (dead) return Promise.reject(dead)
    const answer = new Promise<string>((resolve, reject) => (waiter = { token, resolve, reject, timer: timed ? arm(limit) : undefined }))
    transport.send(command)
    return answer
  }
  const run = <T>(task: () => Promise<T>, stoppable: boolean): Promise<T> => {
    const gen = generation
    const result = queue.then(() => {
      if (dead) throw dead
      if (stoppable && gen !== generation) throw new EngineError('stopped')
      return task()
    })
    queue = result.catch(() => undefined)
    return result
  }
  const configure = async (options: Readonly<Record<string, UciValue>>) => {
    for (const [key, value] of Object.entries(options)) {
      if (key.toLowerCase() === 'multipv') multiPv = Number(value)
      transport.send(`setoption name ${key} value ${value}`)
    }
    await ask('isready', 'readyok')
  }

  const ready = run(async () => {
    await ask('uci', 'uciok')
    await configure(config.options ?? {})
    return { name }
  }, false)

  return {
    ready,
    search(o = {}) {
      return run(async () => {
        if ((o.multiPv ?? 1) !== multiPv) await configure({ MultiPV: o.multiPv ?? 1 })
        const white = whiteToMove(o)
        const lines: Line[] = []
        onInfo = raw => {
          const line = parseInfo(raw, white)
          if (!line) return
          lines[line.multiPv - 1] = line
          o.onInfo?.(lines.filter(Boolean))
        }
        const c = o.clock
        const limits = [
          o.depth && `depth ${o.depth}`,
          o.movetime && `movetime ${o.movetime}`,
          o.nodes && `nodes ${o.nodes}`,
          c && `wtime ${Math.round(c.wtime)} btime ${Math.round(c.btime)} winc ${c.winc ?? 0} binc ${c.binc ?? 0}`,
        ].filter(Boolean)
        transport.send(`position ${o.fen ? `fen ${o.fen}` : 'startpos'}${o.moves?.length ? ` moves ${o.moves.join(' ')}` : ''}`)
        searching = true
        const timer = o.timeout === undefined ? undefined : setTimeout(halt, o.timeout)
        try {
          const [, best, , ponder] = (await ask(['go', ...limits].join(' '), 'bestmove', false)).split(/\s+/)
          return { bestmove: best && best !== '(none)' ? best : null, ponder: ponder ?? null, lines: lines.filter(Boolean) }
        } finally {
          searching = false
          onInfo = null
          clearTimeout(timer)
        }
      }, true)
    },
    setOptions: options => run(() => configure(options), false),
    stop() {
      generation++
      halt()
    },
    quit() {
      if (!dead) transport.send('quit')
      fail(new EngineError('quit'))
    },
  }

  function halt(): void {
    if (!searching || dead || !waiter) return
    waiter.timer = arm(limit)
    transport.send('stop')
  }
}
