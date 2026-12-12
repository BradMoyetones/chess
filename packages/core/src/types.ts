export type Color = 'white' | 'black'

/** Standard roles; any other string is allowed so variants can add pieces. */
export type Role = 'k' | 'q' | 'r' | 'b' | 'n' | 'p' | (string & {})

/** Algebraic square name, such as `e4`. */
export type Square = string

export interface Piece {
  readonly color: Color
  readonly role: Role
}

export interface MoveInput {
  readonly from: Square
  readonly to: Square
  readonly promotion?: Role
}

export interface Geometry {
  readonly files: number
  readonly ranks: number
}

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*'

export type Termination =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient'
  | 'threefold'
  | 'fifty-moves'
  | 'resign'
  | 'timeout'
  | 'agreement'
  | 'abort'
  | 'abandon'
  | 'other'

export interface Ended {
  readonly kind: 'ended'
  readonly result: Result
  readonly termination: Termination
  readonly winner: Color | null
}

export type Status = { readonly kind: 'playing' } | Ended

/** What a move should sound like. The app maps each hint to a file, or plays nothing. */
export type Sound = 'move' | 'capture' | 'castle' | 'check' | 'promote' | 'end'

/** An arrow (with `dest`) or a circle (without), as in PGN `[%cal]` / `[%csl]`. */
export interface Shape {
  readonly orig: Square
  readonly dest?: Square
  readonly brush: string
}

/** Engine evaluation from white's point of view. */
export type Evaluation = { readonly cp: number } | { readonly mate: number }

export interface PlayedMove {
  readonly from: Square
  readonly to: Square
  readonly promotion?: Role
  readonly color: Color
  readonly san: string
  readonly uci: string
  readonly fen: string
  readonly capture: boolean
  readonly castle: boolean
  readonly check: boolean
}

export type MoveResult =
  | { readonly ok: true; readonly move: PlayedMove; readonly path: string }
  /** `wrong`: legal, but not the puzzle's solution. */
  | { readonly ok: false; readonly reason: 'illegal' | 'promotion-required' | 'game-over' | 'wrong' }
