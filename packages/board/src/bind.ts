import type { Color, MoveInput, MoveResult, PositionView, Readable, Square, Unsubscribe } from '@chess-fw/core'
import type { Board } from './board'

/** What the board needs from a store: Game, Analysis and Puzzle all fit. */
export interface Playable {
  readonly subscribe: Readable<BindableSnapshot>['subscribe']
  move(input: MoveInput): MoveResult
  premove?(input: MoveInput): boolean
  cancelPremoves?(): void
}

interface BindableSnapshot {
  readonly viewed: PositionView
  readonly path?: string
  readonly livePath?: string
  readonly status?: { readonly kind: string } | string
  readonly premoves?: readonly MoveInput[]
  readonly premoveDests?: ReadonlyMap<Square, readonly Square[]> | null
  readonly color?: Color
}

export interface BindOptions {
  /** Who may move from this board. Defaults to the puzzle's solver, or both sides. */
  readonly color?: Color | 'both'
}

/** Keeps `board` in sync with `store` and sends the user's moves back to it. Returns a function that undoes the binding. */
export function bind(board: Board, store: Playable, options: BindOptions = {}): Unsubscribe {
  board.set({
    onMove: move => void store.move(move),
    onPremove: move => void store.premove?.(move),
    onPremoveCancel: () => store.cancelPremoves?.(),
  })
  return store.subscribe(s => {
    const v = s.viewed
    const atLive = s.livePath === undefined || s.path === s.livePath
    const status = typeof s.status === 'string' ? s.status : s.status?.kind
    const playing = (status === undefined || status === 'playing') && !v.end
    const color = options.color ?? s.color ?? 'both'
    const canMove = atLive && playing && (color === 'both' || color === v.turn)
    board.set({
      pieces: v.pieces,
      lastMove: v.lastMove,
      check: v.check,
      dests: canMove ? v.dests : null,
      premoveDests: atLive ? (s.premoveDests ?? null) : null,
      // Your pieces still follow the pointer off turn (they go back when dropped), like chess.com
      grabColor: atLive && playing && color !== 'both' ? color : null,
      premoves: s.premoves ?? [],
    })
  })
}
