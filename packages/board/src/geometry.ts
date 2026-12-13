import type { Color, Geometry, Piece, Square } from '@chess-fw/core'

export const STANDARD: Geometry = { files: 8, ranks: 8 }
const FILES = 'abcdefghijklmnopqrstuvwxyz'

export const squareOf = (file: number, rank: number): Square => FILES[file]! + (rank + 1)
export const coordsOf = (square: Square): [file: number, rank: number] => [FILES.indexOf(square[0]!), Number(square.slice(1)) - 1]

/** Column and row of a square on screen, from the top-left corner. */
export function screenOf(square: Square, orientation: Color, g: Geometry): [x: number, y: number] {
  const [f, r] = coordsOf(square)
  return orientation === 'white' ? [f, g.ranks - 1 - r] : [g.files - 1 - f, r]
}

export function squareAtScreen(x: number, y: number, orientation: Color, g: Geometry): Square | null {
  if (x < 0 || y < 0 || x >= g.files || y >= g.ranks) return null
  return orientation === 'white' ? squareOf(x, g.ranks - 1 - y) : squareOf(g.files - 1 - x, y)
}

export const isLight = (square: Square): boolean => {
  const [f, r] = coordsOf(square)
  return (f + r) % 2 === 1
}

export interface Placed {
  readonly id: number
  readonly piece: Piece
  readonly square: Square
}

/**
 * Matches the pieces on screen to the next position so a piece that moved keeps its element
 * (and slides) instead of being destroyed and created again. A vanished piece is matched with
 * the nearest new square holding the same color and role.
 */
export function reconcile(
  prev: readonly Placed[],
  next: ReadonlyMap<Square, Piece>,
  newId: () => number,
): { placed: Placed[]; removed: Placed[] } {
  const same = (a: Piece, b: Piece) => a.color === b.color && a.role === b.role
  const placed: Placed[] = []
  const free = new Map(next)
  const missing: Placed[] = []
  for (const p of prev) {
    const there = free.get(p.square)
    if (there && same(there, p.piece)) {
      placed.push(p)
      free.delete(p.square)
    } else missing.push(p)
  }
  const dist = (a: Square, b: Square) => {
    const [af, ar] = coordsOf(a)
    const [bf, br] = coordsOf(b)
    return Math.hypot(af - bf, ar - br)
  }
  for (const [square, piece] of free) {
    let best = -1
    for (let i = 0; i < missing.length; i++)
      if (same(missing[i]!.piece, piece) && (best < 0 || dist(missing[i]!.square, square) < dist(missing[best]!.square, square))) best = i
    if (best >= 0) placed.push({ ...missing.splice(best, 1)[0]!, square })
    else placed.push({ id: newId(), piece, square })
  }
  return { placed, removed: missing }
}

/** SVG path for an arrow between square centers, in square units. Knight jumps bend into an L. */
export function arrowPath(from: [number, number], to: [number, number], shorten = 0.3): string {
  const [x0, y0] = [from[0] + 0.5, from[1] + 0.5]
  const [x1, y1] = [to[0] + 0.5, to[1] + 0.5]
  const dx = x1 - x0
  const dy = y1 - y0
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)
  const corner: [number, number] | null = knight ? (Math.abs(dx) > Math.abs(dy) ? [x1, y0] : [x0, y1]) : null
  const [sx, sy] = corner ?? [x0, y0]
  const len = Math.hypot(x1 - sx, y1 - sy)
  const ex = x1 - ((x1 - sx) / len) * shorten
  const ey = y1 - ((y1 - sy) / len) * shorten
  const f = (n: number) => +n.toFixed(3)
  return corner ? `M${f(x0)} ${f(y0)}L${f(sx)} ${f(sy)}L${f(ex)} ${f(ey)}` : `M${f(x0)} ${f(y0)}L${f(ex)} ${f(ey)}`
}
