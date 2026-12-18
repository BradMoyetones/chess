// The only module that knows chess.js. Swapping the rules engine means rewriting this file.
import { Chess, validateFen as chessJsValidate } from 'chess.js'
import type { Color, Ended, MoveInput, Piece, PlayedMove, Role, Square } from './types'

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const colorOf = (c: 'w' | 'b'): Color => (c === 'w' ? 'white' : 'black')
export const opposite = (c: Color): Color => (c === 'white' ? 'black' : 'white')

export interface Analysed {
  readonly fen: string
  readonly turn: Color
  readonly pieces: ReadonlyMap<Square, Piece>
  readonly dests: ReadonlyMap<Square, readonly Square[]>
  readonly check: Square | null
  /** Game end that the position alone decides (mate, stalemate, insufficient material, 50 moves). */
  readonly end: Ended | null
}

export function analyse(fen: string): Analysed {
  const chess = new Chess(fen)
  const turn = colorOf(chess.turn())
  const pieces = new Map<Square, Piece>()
  for (const row of chess.board())
    for (const cell of row) if (cell) pieces.set(cell.square, { color: colorOf(cell.color), role: cell.type })

  const dests = new Map<Square, Square[]>()
  const moves = chess.moves({ verbose: true })
  for (const m of moves) {
    const list = dests.get(m.from) ?? []
    if (!list.includes(m.to)) list.push(m.to)
    dests.set(m.from, list)
  }

  const inCheck = chess.inCheck()
  const check = inCheck ? (chess.findPiece({ type: 'k', color: chess.turn() })[0] ?? null) : null

  let end: Ended | null = null
  if (moves.length === 0 && inCheck)
    end = { kind: 'ended', result: turn === 'white' ? '0-1' : '1-0', termination: 'checkmate', winner: opposite(turn) }
  else if (moves.length === 0) end = draw('stalemate')
  else if (chess.isInsufficientMaterial()) end = draw('insufficient')
  else if (chess.isDrawByFiftyMoves()) end = draw('fifty-moves')

  return { fen: chess.fen(), turn, pieces, dests, check, end }
}

export const draw = (termination: Ended['termination']): Ended => ({
  kind: 'ended',
  result: '1/2-1/2',
  termination,
  winner: null,
})

const UCI = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/

/** Accepts a move object, a UCI string (`e7e8q`) or SAN (`Nf3`). */
export function applyMove(fen: string, input: MoveInput | string): PlayedMove | 'illegal' | 'promotion-required' {
  const chess = new Chess(fen)
  let move: MoveInput | string = input
  if (typeof input === 'string') {
    const uci = UCI.exec(input)
    if (uci) move = { from: uci[1]!, to: uci[2]!, ...(uci[3] ? { promotion: uci[3] } : {}) }
  }
  if (typeof move !== 'string') {
    const { from, to, promotion } = move
    const candidates = chess.moves({ verbose: true }).filter(m => m.from === from && m.to === to)
    if (candidates.length === 0) return 'illegal'
    if (candidates.some(m => m.promotion) && !promotion) return 'promotion-required'
    move = { from, to, ...(promotion ? { promotion } : {}) }
  }
  let played
  try {
    played = chess.move(move as string | { from: string; to: string; promotion?: string })
  } catch {
    return 'illegal'
  }
  return {
    from: played.from,
    to: played.to,
    ...(played.promotion ? { promotion: played.promotion as Role } : {}),
    color: colorOf(played.color),
    san: played.san,
    uci: played.from + played.to + (played.promotion ?? ''),
    fen: played.after,
    capture: played.isCapture(),
    castle: played.isKingsideCastle() || played.isQueensideCastle(),
    check: /[+#]$/.test(played.san),
  }
}

export function validateFen(fen: string): { ok: true } | { ok: false; error: string } {
  const r = chessJsValidate(fen)
  return r.ok ? { ok: true } : { ok: false, error: r.error ?? 'invalid FEN' }
}

/** Key for repetition: board, turn, castling and en passant, without the move counters. */
export const positionKey = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')

/** Squares of the `color` pieces that attack `square` in this position (pins ignored), whoever is to move. */
export function attackers(fen: string, square: Square, color: Color): Square[] {
  return new Chess(fen, { skipValidation: true }).attackers(square as Parameters<Chess['attackers']>[0], color === 'white' ? 'w' : 'b')
}

const FILES = 'abcdefgh'
const sq = (f: number, r: number): Square | null => (f >= 0 && f < 8 && r >= 0 && r < 8 ? FILES[f]! + (r + 1) : null)
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const
const ROOK = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
const BISHOP = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const

/**
 * Squares each piece of `color` could reach on its next turn, by movement pattern only:
 * blockers are ignored because the position will change before the premove runs.
 */
export function premoveDests(pieces: ReadonlyMap<Square, Piece>, color: Color): Map<Square, Square[]> {
  const out = new Map<Square, Square[]>()
  for (const [from, piece] of pieces) {
    if (piece.color !== color) continue
    const f = FILES.indexOf(from[0]!)
    const r = Number(from.slice(1)) - 1
    const to: (Square | null)[] = []
    const step = (deltas: readonly (readonly [number, number])[]) => deltas.forEach(([df, dr]) => to.push(sq(f + df, r + dr)))
    const slide = (deltas: readonly (readonly [number, number])[]) =>
      deltas.forEach(([df, dr]) => {
        for (let i = 1; i < 8; i++) to.push(sq(f + df * i, r + dr * i))
      })
    switch (piece.role) {
      case 'n': step(KNIGHT); break
      case 'b': slide(BISHOP); break
      case 'r': slide(ROOK); break
      case 'q': slide(ROOK); slide(BISHOP); break
      case 'k': {
        step(KING)
        const home = color === 'white' ? 0 : 7
        const own = (s: Square) => pieces.get(s)?.color === color && pieces.get(s)?.role === 'r'
        if (r === home && f === 4) {
          if (own(sq(7, home)!)) to.push(sq(6, home))
          if (own(sq(0, home)!)) to.push(sq(2, home))
        }
        break
      }
      case 'p': {
        const dir = color === 'white' ? 1 : -1
        to.push(sq(f, r + dir), sq(f - 1, r + dir), sq(f + 1, r + dir))
        if (r === (color === 'white' ? 1 : 6)) to.push(sq(f, r + 2 * dir))
        break
      }
    }
    const list = to.filter((s): s is Square => s !== null)
    if (list.length) out.set(from, list)
  }
  return out
}

/** SAN of a line of UCI moves from `fen`, such as an engine's pv. Stops at the first move that isn't legal. */
export function sanLine(fen: string, moves: readonly string[]): string[] {
  const out: string[] = []
  for (const uci of moves) {
    const played = applyMove(fen, uci)
    if (typeof played === 'string') break
    out.push(played.san)
    fen = played.fen
  }
  return out
}
