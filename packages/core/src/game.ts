import { createClock, pause, press, remaining, type ClockConfig, type ClockState } from './clock'
import { parsePgn, writePgn, type Headers } from './pgn'
import { viewOf, type PositionView } from './position'
import { applyMove, draw, opposite, positionKey, premoveDests, START_FEN } from './rules'
import { createStore, type Emitter, type Event, type Readable } from './store'
import { addChild, createRoot, idOf, lineTo, mainlinePath, nodeAt, parentPath, removeAt, type Path, type TreeNode } from './tree'
import type { Color, Ended, MoveInput, MoveResult, PlayedMove, Result, Sound, Square, Status, Termination } from './types'

declare function setTimeout(cb: () => void, ms: number): unknown
declare function clearTimeout(id: unknown): void

export interface GameOptions {
  readonly fen?: string
  readonly pgn?: string
  readonly headers?: Headers
  readonly clock?: ClockConfig
  /** The side that may queue premoves (the local player). Omit to disable premoves. */
  readonly premove?: Color
  /** Clock time source, in ms. Defaults to Date.now. */
  readonly now?: () => number
}

export interface GameSnapshot {
  readonly version: number
  readonly tree: TreeNode
  /** Node being viewed. */
  readonly path: Path
  /** Last move of the game. Moves are always played here. */
  readonly livePath: Path
  readonly viewed: PositionView
  readonly live: PositionView
  readonly status: Status
  readonly clock: ClockState | null
  readonly premoves: readonly MoveInput[]
  /** Where the premove side's pieces may be dragged while waiting, or null when premoves don't apply. */
  readonly premoveDests: ReadonlyMap<Square, readonly Square[]> | null
  readonly headers: Headers
}

export interface GameEvents {
  move: { readonly move: PlayedMove; readonly sound: Sound; readonly path: Path; readonly premove: boolean }
  end: Ended
}

export type NavigateTarget = Path | 'first' | 'prev' | 'next' | 'last'

export interface Game extends Readable<GameSnapshot>, Emitter<GameEvents> {
  /** Plays a move for the side to move, at the live position. */
  move(input: MoveInput | string): MoveResult
  /** Queues a move for the premove side while it waits. Returns false if it isn't a possible move. */
  premove(input: MoveInput): boolean
  cancelPremoves(): void
  navigate(target: NavigateTarget): void
  /** Undoes the last `plies` moves of the game and restores the clocks they used. */
  takeback(plies?: number): void
  resign(color: Color): void
  /** Ends the game as a draw by agreement. */
  draw(): void
  abort(): void
  /** Ends the game with a result decided elsewhere, such as a server. */
  end(result: Result, termination: Termination): void
  /** Replaces the clock, such as with the server's authoritative times. */
  setClock(clock: ClockState): void
  load(options: Pick<GameOptions, 'fen' | 'pgn' | 'headers'>): void
  pgn(): string
  /** Stops the clock timer and drops all listeners. */
  dispose(): void
}

type State = Omit<GameSnapshot, 'version'>

const winnerOf = (result: Result): Color | null => (result === '1-0' ? 'white' : result === '0-1' ? 'black' : null)
const ended = (result: Result, termination: Termination): Ended => ({ kind: 'ended', result, termination, winner: winnerOf(result) })

// Only king, or king + one minor piece, cannot mate: a timeout against it is a draw.
function cannotMate(view: PositionView, color: Color): boolean {
  const roles = [...view.pieces.values()].filter(p => p.color === color && p.role !== 'k').map(p => p.role)
  return roles.length === 0 || (roles.length === 1 && (roles[0] === 'n' || roles[0] === 'b'))
}

function soundOf(move: PlayedMove, end: boolean): Sound {
  if (end) return 'end'
  if (move.check) return 'check'
  if (move.promotion) return 'promote'
  if (move.castle) return 'castle'
  return move.capture ? 'capture' : 'move'
}

export function createGame(options: GameOptions = {}): Game {
  const now = options.now ?? Date.now
  const premoveSide = options.premove ?? null
  let timer: unknown = null

  function initial(o: Pick<GameOptions, 'fen' | 'pgn' | 'headers'>): State {
    const parsed = o.pgn ? parsePgn(o.pgn) : { headers: {}, tree: createRoot(o.fen ?? START_FEN) }
    const tree = parsed.tree
    const livePath = mainlinePath(tree)
    const live = viewOf(nodeAt(tree, livePath)!)
    const headers = { ...parsed.headers, ...o.headers }
    const result = headers.Result as Result | undefined
    const status: Status = live.end ?? (result && result !== '*' ? ended(result, 'other') : { kind: 'playing' })
    return derive({ tree, path: livePath, livePath, status, clock: options.clock ? createClock(options.clock) : null, premoves: [], headers })
  }

  // Fills the fields that follow from the others.
  function derive(s: Omit<State, 'viewed' | 'live' | 'premoveDests'>): State {
    const live = viewOf(nodeAt(s.tree, s.livePath)!)
    const viewed = viewOf(nodeAt(s.tree, s.path)!)
    const waiting = premoveSide !== null && s.status.kind === 'playing' && live.turn !== premoveSide
    return { ...s, live, viewed, premoveDests: waiting ? premoveDests(live.pieces, premoveSide) : null }
  }

  const store = createStore<GameSnapshot, GameEvents>(initial(options))
  const get = (): State => store.getSnapshot()

  function commit(next: State, events: Event<GameEvents>[] = []): void {
    store.commit(next, events)
    schedule()
  }

  // One timer for the running side's flag; nothing ticks.
  function schedule(): void {
    if (timer !== null) clearTimeout(timer)
    timer = null
    const { clock, status } = get()
    if (!clock?.running || status.kind !== 'playing') return
    timer = setTimeout(flag, remaining(clock, clock.running, now()) + 1)
  }

  function flag(): void {
    const s = get()
    const side = s.clock?.running
    if (!side || s.status.kind !== 'playing' || remaining(s.clock!, side, now()) > 0) return schedule()
    const status = cannotMate(s.live, opposite(side)) ? draw('timeout') : ended(side === 'white' ? '0-1' : '1-0', 'timeout')
    commit(derive({ ...s, status, clock: pause(s.clock!, now()), premoves: [] }), [['end', status]])
  }

  /** Applies one move at the live position. Returns the new state and its events, without committing. */
  function play(s: State, input: MoveInput | string, viaPremove: boolean): { state: State; events: Event<GameEvents>[]; result: MoveResult } {
    if (s.status.kind !== 'playing') return { state: s, events: [], result: { ok: false, reason: 'game-over' } }
    const played = applyMove(s.live.fen, input)
    if (typeof played === 'string') return { state: s, events: [], result: { ok: false, reason: played } }

    const t = now()
    const line = lineTo(s.tree, s.livePath)
    const moverPly = line.length // moves played so far in this game, counting this one
    const clock = s.clock && press(s.clock, played.color, moverPly >= 2 ? opposite(played.color) : null, t)
    const child: TreeNode = {
      id: idOf(played.uci),
      ply: s.live.ply + 1,
      fen: played.fen,
      san: played.san,
      uci: played.uci,
      children: [],
      ...(clock ? { clock: clock[played.color] } : {}),
    }
    // The game line has no variations: drop whatever followed the live node.
    const base = nodeAt(s.tree, s.livePath)!.children.length ? removeAt(s.tree, s.livePath + nodeAt(s.tree, s.livePath)!.children[0]!.id) : s.tree
    const tree = addChild(base, s.livePath, child)
    const livePath = s.livePath + child.id

    const keys = [...line.map(n => n.fen), played.fen].map(positionKey)
    const repeated = keys.filter(k => k === keys[keys.length - 1]).length >= 3
    const view = viewOf(nodeAt(tree, livePath)!)
    const end = view.end ?? (repeated ? draw('threefold') : null)
    const status: Status = end ?? { kind: 'playing' }
    const state = derive({ ...s, tree, livePath, path: livePath, status, clock: end && clock ? pause(clock, t) : clock, premoves: end ? [] : s.premoves })
    const events: Event<GameEvents>[] = [['move', { move: played, sound: soundOf(played, !!end), path: livePath, premove: viaPremove }]]
    if (end) events.push(['end', end])
    return { state, events, result: { ok: true, move: played, path: livePath } }
  }

  function end(result: Result, termination: Termination): void {
    const s = get()
    if (s.status.kind !== 'playing') return
    const status = ended(result, termination)
    commit(derive({ ...s, status, clock: s.clock && pause(s.clock, now()), premoves: [] }), [['end', status]])
  }

  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    on: store.on,

    move(input) {
      let { state, events, result } = play(get(), input, false)
      if (!result.ok) return result
      // The opponent's move may unlock a queued premove.
      const [next, ...rest] = state.premoves
      if (next && state.live.turn === premoveSide) {
        const pre = play({ ...state, premoves: rest }, next, true)
        state = pre.result.ok ? pre.state : derive({ ...state, premoves: [] })
        events = [...events, ...pre.events]
      }
      commit(state, events)
      return result
    },

    premove(input) {
      const s = get()
      if (!s.premoveDests?.get(input.from)?.includes(input.to)) return false
      // A new premove for a piece already queued replaces the queue, as players expect.
      const premoves = s.premoves.some(p => p.to === input.from || p.from === input.from) ? [input] : [...s.premoves, input]
      commit({ ...s, premoves })
      return true
    },

    cancelPremoves() {
      const s = get()
      if (s.premoves.length) commit({ ...s, premoves: [] })
    },

    navigate(target) {
      const s = get()
      let path = target
      if (target === 'first') path = ''
      else if (target === 'last') path = s.livePath
      else if (target === 'prev') path = parentPath(s.path)
      else if (target === 'next') path = s.path + (nodeAt(s.tree, s.path)?.children[0]?.id ?? '')
      if (path !== s.path && nodeAt(s.tree, path)) commit(derive({ ...s, path }))
    },

    takeback(plies = 1) {
      const s = get()
      const line = lineTo(s.tree, s.livePath)
      const keep = Math.max(1, line.length - plies)
      if (keep === line.length) return
      const livePath = s.livePath.slice(0, (keep - 1) * 2)
      const tree = removeAt(s.tree, s.livePath.slice(0, keep * 2))
      let clock = s.clock
      if (clock) {
        const kept = line.slice(1, keep)
        const last = (c: Color) => kept.filter(n => n.ply % 2 === (c === 'white' ? 1 : 0)).pop()?.clock
        const init = options.clock!.initial
        const running = kept.length >= 2 ? viewOf(line[keep - 1]!).turn : null
        clock = { ...clock, white: last('white') ?? init, black: last('black') ?? init, running, since: now() }
      }
      commit(derive({ ...s, tree, livePath, path: livePath, status: { kind: 'playing' }, clock, premoves: [] }))
    },

    resign: color => end(color === 'white' ? '0-1' : '1-0', 'resign'),
    draw: () => end('1/2-1/2', 'agreement'),
    abort: () => end('*', 'abort'),
    end,

    setClock(clock) {
      commit({ ...get(), clock })
    },

    load(o) {
      commit(initial(o))
    },

    pgn() {
      const s = get()
      const result = s.status.kind === 'ended' ? s.status.result : '*'
      return writePgn(s.tree, { ...s.headers, Result: result })
    },

    dispose() {
      if (timer !== null) clearTimeout(timer)
      timer = null
      store.clear()
    },
  }
}
