import { analyse, START_FEN, validateFen } from './rules'
import { createStore, type Readable } from './store'
import type { Color, Piece, Square } from './types'

export interface Castling {
  readonly whiteShort: boolean
  readonly whiteLong: boolean
  readonly blackShort: boolean
  readonly blackLong: boolean
}

export interface EditorSnapshot {
  readonly version: number
  readonly pieces: ReadonlyMap<Square, Piece>
  readonly turn: Color
  /** Castling the user allows; rights without king and rook in place are left out of `fen`. */
  readonly castling: Castling
  /** The en passant square, if the side to move can take on it; it drops out when the position no longer allows it. */
  readonly enPassant: Square | null
  /** Squares en passant could be on now: a pawn of the side not to move just went two squares and one of the side to
   *  move stands next to it. */
  readonly enPassantSquares: readonly Square[]
  readonly fen: string
  readonly valid: { readonly ok: true } | { readonly ok: false; readonly error: string }
}

export interface Editor extends Readable<EditorSnapshot> {
  put(square: Square, piece: Piece | null): void
  clear(): void
  reset(): void
  setTurn(color: Color): void
  setCastling(castling: Partial<Castling>): void
  setEnPassant(square: Square | null): void
  load(fen: string): boolean
  dispose(): void
}

const FILES = 'abcdefgh'

const isPiece = (pieces: ReadonlyMap<Square, Piece>, s: Square, color: Color, role: string) => pieces.get(s)?.color === color && pieces.get(s)?.role === role

export function enPassantSquares(pieces: ReadonlyMap<Square, Piece>, turn: Color): Square[] {
  const [target, from, pawn, own] = turn === 'white' ? ['6', '7', '5', 'black'] as const : ['3', '2', '4', 'white'] as const
  return [...FILES].flatMap((f, i) => {
    const side = [FILES[i - 1], FILES[i + 1]].filter(Boolean) as string[]
    const ok = isPiece(pieces, f + pawn, own, 'p') && !pieces.has(f + target) && !pieces.has(f + from) && side.some(x => isPiece(pieces, x + pawn, turn, 'p'))
    return ok ? [f + target] : []
  })
}

function toFen(pieces: ReadonlyMap<Square, Piece>, turn: Color, c: Castling, ep: Square | null): string {
  const rows: string[] = []
  for (let r = 8; r >= 1; r--) {
    let row = ''
    let empty = 0
    for (const f of FILES) {
      const p = pieces.get(f + r)
      if (!p) {
        empty++
        continue
      }
      if (empty) row += empty
      empty = 0
      row += p.color === 'white' ? p.role.toUpperCase() : p.role
    }
    rows.push(row + (empty || ''))
  }
  const is = (s: Square, color: Color, role: string) => isPiece(pieces, s, color, role)
  const rights =
    (c.whiteShort && is('e1', 'white', 'k') && is('h1', 'white', 'r') ? 'K' : '') +
    (c.whiteLong && is('e1', 'white', 'k') && is('a1', 'white', 'r') ? 'Q' : '') +
    (c.blackShort && is('e8', 'black', 'k') && is('h8', 'black', 'r') ? 'k' : '') +
    (c.blackLong && is('e8', 'black', 'k') && is('a8', 'black', 'r') ? 'q' : '')
  return `${rows.join('/')} ${turn === 'white' ? 'w' : 'b'} ${rights || '-'} ${ep ?? '-'} 0 1`
}

export function createEditor(options: { fen?: string } = {}): Editor {
  // The square asked for is kept while editing, so it comes back if the position allows it again
  let wanted: Square | null = null
  const build = (pieces: ReadonlyMap<Square, Piece>, turn: Color, castling: Castling): Omit<EditorSnapshot, 'version'> => {
    const squares = enPassantSquares(pieces, turn)
    const enPassant = wanted && squares.includes(wanted) ? wanted : null
    const fen = toFen(pieces, turn, castling, enPassant)
    return { pieces, turn, castling, enPassant, enPassantSquares: squares, fen, valid: validateFen(fen) }
  }
  const fromFen = (fen: string) => {
    const [, , rights = '-', ep = '-'] = fen.split(' ')
    const castling = { whiteShort: rights.includes('K'), whiteLong: rights.includes('Q'), blackShort: rights.includes('k'), blackLong: rights.includes('q') }
    wanted = ep === '-' ? null : ep
    const a = analyse(fen)
    return build(a.pieces, a.turn, castling)
  }
  const store = createStore<EditorSnapshot, Record<never, never>>(fromFen(options.fen ?? START_FEN))
  const get = store.getSnapshot
  const set = (patch: Partial<Pick<EditorSnapshot, 'pieces' | 'turn' | 'castling'>>) => {
    const s = { ...get(), ...patch }
    store.commit(build(s.pieces, s.turn, s.castling))
  }

  return {
    getSnapshot: get,
    subscribe: store.subscribe,
    put(square, piece) {
      const pieces = new Map(get().pieces)
      if (piece) pieces.set(square, piece)
      else pieces.delete(square)
      set({ pieces })
    },
    clear: () => set({ pieces: new Map() }),
    reset: () => store.commit(fromFen(START_FEN)),
    setTurn: turn => set({ turn }),
    setCastling: c => set({ castling: { ...get().castling, ...c } }),
    setEnPassant(square) {
      wanted = square
      set({})
    },
    load(fen) {
      if (!validateFen(fen).ok) return false
      store.commit(fromFen(fen))
      return true
    },
    dispose: store.clear,
  }
}
