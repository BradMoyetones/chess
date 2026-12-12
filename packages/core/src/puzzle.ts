import { viewOf, type PositionView } from './position'
import { applyMove } from './rules'
import { createStore, type Emitter, type Event, type Readable } from './store'
import { addChild, createRoot, idOf, nodeAt, type Path, type TreeNode } from './tree'
import type { Color, MoveInput, MoveResult, PlayedMove } from './types'

/** Lichess puzzle format: FEN before the opponent's move, then UCI moves starting with that move. */
export interface PuzzleOptions {
  readonly fen: string
  readonly moves: readonly string[]
}

export interface PuzzleSnapshot {
  readonly version: number
  readonly tree: TreeNode
  readonly path: Path
  readonly viewed: PositionView
  /** The side the solver plays. */
  readonly color: Color
  readonly status: 'playing' | 'solved'
  /** True once any wrong move was tried. */
  readonly failed: boolean
  /** Solver moves done and needed. */
  readonly progress: { readonly done: number; readonly total: number }
}

export interface PuzzleEvents {
  move: { readonly move: PlayedMove; readonly path: Path; readonly solver: boolean }
  /** A wrong move. It is not played. */
  fail: { readonly move: PlayedMove }
  solved: { readonly failed: boolean }
}

export interface Puzzle extends Readable<PuzzleSnapshot>, Emitter<PuzzleEvents> {
  /** Tries a solver move. A correct one also plays the opponent's reply. */
  move(input: MoveInput | string): MoveResult
  /** The expected next move. */
  hint(): MoveInput | null
  dispose(): void
}

type State = Omit<PuzzleSnapshot, 'version'>

export function createPuzzle({ fen, moves }: PuzzleOptions): Puzzle {
  if (moves.length < 2) throw new Error('A puzzle needs the opponent move and at least one solver move')
  const total = Math.floor(moves.length / 2)

  const append = (tree: TreeNode, path: Path, move: PlayedMove): [TreeNode, Path] => {
    const parent = nodeAt(tree, path)!
    const child: TreeNode = { id: idOf(move.uci), ply: parent.ply + 1, fen: move.fen, san: move.san, uci: move.uci, children: [] }
    return [addChild(tree, path, child), path + child.id]
  }
  const play = (from: string, uci: string): PlayedMove => {
    const m = applyMove(from, uci)
    if (typeof m === 'string') throw new Error(`Puzzle move ${uci} is not legal`)
    return m
  }

  const opening = play(fen, moves[0]!)
  const [tree0, path0] = append(createRoot(fen), '', opening)
  const store = createStore<PuzzleSnapshot, PuzzleEvents>({
    tree: tree0,
    path: path0,
    viewed: viewOf(nodeAt(tree0, path0)!),
    color: opening.color === 'white' ? 'black' : 'white',
    status: 'playing',
    failed: false,
    progress: { done: 0, total },
  })
  const get = store.getSnapshot
  const nextIndex = (s: State) => 1 + s.progress.done * 2

  return {
    getSnapshot: get,
    subscribe: store.subscribe,
    on: store.on,

    move(input) {
      const s = get()
      if (s.status === 'solved') return { ok: false, reason: 'game-over' }
      const played = applyMove(s.viewed.fen, input)
      if (typeof played === 'string') return { ok: false, reason: played }
      const expected = moves[nextIndex(s)]!
      const mates = played.san.endsWith('#')
      if (played.uci !== expected && !mates) {
        store.commit({ ...s, failed: true }, [['fail', { move: played }]])
        return { ok: false, reason: 'wrong' }
      }
      let [tree, path] = append(s.tree, s.path, played)
      const events: Event<PuzzleEvents>[] = [['move', { move: played, path, solver: true }]]
      const done = s.progress.done + 1
      const solved = mates || done === total
      const reply = moves[nextIndex(s) + 1]
      if (!solved && reply) {
        const answer = play(played.fen, reply)
        ;[tree, path] = append(tree, path, answer)
        events.push(['move', { move: answer, path, solver: false }])
      }
      if (solved) events.push(['solved', { failed: s.failed }])
      store.commit(
        { ...s, tree, path, viewed: viewOf(nodeAt(tree, path)!), status: solved ? 'solved' : 'playing', progress: { done, total } },
        events,
      )
      return { ok: true, move: played, path }
    },

    hint() {
      const s = get()
      const uci = s.status === 'playing' ? moves[nextIndex(s)] : undefined
      return uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) } : null
    },

    dispose: store.clear,
  }
}
