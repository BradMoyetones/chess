import { viewOf, type PositionView } from './position'
import { applyMove } from './rules'
import { createStore, type Emitter, type Event, type Readable } from './store'
import type { NavigateTarget } from './game'
import { addChild, createRoot, idOf, nodeAt, parentPath, type Path, type TreeNode } from './tree'
import type { Color, MoveInput, MoveResult, PlayedMove } from './types'

/** Lichess puzzle format: FEN before the opponent's move, then UCI moves starting with that move. */
export interface PuzzleOptions {
  readonly fen: string
  readonly moves: readonly string[]
}

export interface PuzzleSnapshot {
  readonly version: number
  readonly tree: TreeNode
  /** The position on the board, which may be behind the live one while the solver looks back. */
  readonly path: Path
  /** The latest position played. */
  readonly livePath: Path
  readonly viewed: PositionView
  /** The side the solver plays. */
  readonly color: Color
  readonly status: 'playing' | 'solved'
  /** The opponent's next move waits for advance(): at the start and after each correct solver move. The app picks
   *  the pause, so the reply never lands at the same instant as the solver's move. */
  readonly pending: boolean
  /** True once any wrong move was tried. */
  readonly failed: boolean
  /** A wrong move left on the board (as chess.com does) until retry(); nothing can be played meanwhile. */
  readonly mistake: PlayedMove | null
  /** Solver moves done and needed. */
  readonly progress: { readonly done: number; readonly total: number }
}

export interface PuzzleEvents {
  move: { readonly move: PlayedMove; readonly path: Path; readonly solver: boolean }
  /** A wrong move. It shows on the board as `mistake` but is not part of the line. */
  fail: { readonly move: PlayedMove }
  solved: { readonly failed: boolean }
}

export interface Puzzle extends Readable<PuzzleSnapshot>, Emitter<PuzzleEvents> {
  /** Plays the pending opponent move. Returns false when none is pending. */
  advance(): boolean
  /** Tries a solver move from the live position. A correct one leaves the opponent's reply pending. */
  move(input: MoveInput | string): MoveResult
  /** Takes back the wrong move on the board. */
  retry(): void
  /** Shows an earlier (or the live) position of the line. */
  navigate(target: NavigateTarget): void
  /** The expected next move, or null while the opponent's move is pending. */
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
  const first = play(fen, moves[0]!) // checked up front: a broken puzzle fails here, not mid-solve
  const tree0 = createRoot(fen)
  const store = createStore<PuzzleSnapshot, PuzzleEvents>({
    tree: tree0,
    path: '',
    livePath: '',
    viewed: viewOf(tree0),
    color: first.color === 'white' ? 'black' : 'white',
    status: 'playing',
    pending: true,
    failed: false,
    mistake: null,
    progress: { done: 0, total },
  })
  const get = store.getSnapshot
  // Moves 0, 2, 4… are the opponent's; 1, 3, 5… the solver's
  const nextIndex = (s: State) => s.progress.done * 2 + (s.pending ? 0 : 1)
  const at = (tree: TreeNode, path: Path) => viewOf(nodeAt(tree, path)!)

  return {
    getSnapshot: get,
    subscribe: store.subscribe,
    on: store.on,

    advance() {
      const s = get()
      if (!s.pending) return false
      const live = nodeAt(s.tree, s.livePath)!
      const answer = play(live.fen, moves[nextIndex(s)]!)
      const [tree, livePath] = append(s.tree, s.livePath, answer)
      // The view follows the live line unless the solver is looking back
      const path = s.path === s.livePath ? livePath : s.path
      store.commit({ ...s, tree, livePath, path, viewed: at(tree, path), pending: false }, [['move', { move: answer, path: livePath, solver: false }]])
      return true
    },

    move(input) {
      const s = get()
      if (s.status === 'solved') return { ok: false, reason: 'game-over' }
      if (s.pending || s.mistake) return { ok: false, reason: 'illegal' }
      const played = applyMove(nodeAt(s.tree, s.livePath)!.fen, input)
      if (typeof played === 'string') return { ok: false, reason: played }
      const mates = played.san.endsWith('#')
      if (played.uci !== moves[nextIndex(s)] && !mates) {
        const live = nodeAt(s.tree, s.livePath)!
        const shown: TreeNode = { id: idOf(played.uci), ply: live.ply + 1, fen: played.fen, san: played.san, uci: played.uci, children: [] }
        store.commit({ ...s, failed: true, mistake: played, path: s.livePath, viewed: viewOf(shown) }, [['fail', { move: played }]])
        return { ok: false, reason: 'wrong' }
      }
      const [tree, livePath] = append(s.tree, s.livePath, played)
      const done = s.progress.done + 1
      const solved = mates || done === total
      const events: Event<PuzzleEvents>[] = [['move', { move: played, path: livePath, solver: true }]]
      if (solved) events.push(['solved', { failed: s.failed }])
      store.commit(
        { ...s, tree, livePath, path: livePath, viewed: at(tree, livePath), status: solved ? 'solved' : 'playing', pending: !solved, progress: { done, total } },
        events,
      )
      return { ok: true, move: played, path: livePath }
    },

    retry() {
      const s = get()
      if (s.mistake) store.commit({ ...s, mistake: null, path: s.livePath, viewed: at(s.tree, s.livePath) }, [])
    },

    navigate(target) {
      const s = get()
      if (s.mistake) return
      const path =
        target === 'first' ? '' : target === 'last' ? s.livePath : target === 'prev' ? parentPath(s.path) : target === 'next' ? s.path + (nodeAt(s.tree, s.path)?.children[0]?.id ?? '') : target
      if (path === s.path || !s.livePath.startsWith(path) || !nodeAt(s.tree, path)) return
      store.commit({ ...s, path, viewed: at(s.tree, path) }, [])
    },

    hint() {
      const s = get()
      const uci = s.status === 'playing' && !s.pending ? moves[nextIndex(s)] : undefined
      return uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) } : null
    },

    dispose: store.clear,
  }
}
