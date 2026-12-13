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

/** Arrow proportions, in square sizes. */
export interface ArrowStyle {
  /** Shaft thickness. */
  readonly width: number
  readonly headLength: number
  readonly headWidth: number
  /** Gap between the start square's center and the tail. */
  readonly start: number
}

export const DEFAULT_ARROW: ArrowStyle = { width: 0.24, headLength: 0.36, headWidth: 0.53, start: 0.36 }

/**
 * The outline of an arrow between square centers, in square units, as one SVG path: the tip lands on the target's
 * center. Knight jumps bend into an L (long leg first) with a square outer corner. One closed shape, so a translucent
 * fill never doubles where shaft and head meet.
 */
export function arrowShape(from: [number, number], to: [number, number], a: ArrowStyle = DEFAULT_ARROW): string {
  const [x0, y0] = [from[0] + 0.5, from[1] + 0.5]
  const [x1, y1] = [to[0] + 0.5, to[1] + 0.5]
  const dx = x1 - x0
  const dy = y1 - y0
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)
  const corner: [number, number] | null = knight ? (Math.abs(dx) > Math.abs(dy) ? [x1, y0] : [x0, y1]) : null
  const unit = (ax: number, ay: number, bx: number, by: number): [number, number] => {
    const l = Math.hypot(bx - ax, by - ay)
    return [(bx - ax) / l, (by - ay) / l]
  }
  // The last leg ends in the head; the first starts `start` away from the origin's center
  const [lx, ly] = corner ?? [x0, y0]
  const [ux, uy] = unit(lx, ly, x1, y1)
  const [nx, ny] = [-uy, ux]
  const [fx, fy] = corner ? unit(x0, y0, corner[0], corner[1]) : [ux, uy]
  const [mx, my] = [-fy, fx]
  const tail: [number, number] = [x0 + fx * a.start, y0 + fy * a.start]
  const base: [number, number] = [x1 - ux * a.headLength, y1 - uy * a.headLength]
  const w = a.width / 2
  const h = a.headWidth / 2
  const side = (s: 1 | -1): [number, number][] => {
    const pts: [number, number][] = [[tail[0] + mx * w * s, tail[1] + my * w * s]]
    if (corner) pts.push([corner[0] + (mx + nx) * w * s, corner[1] + (my + ny) * w * s])
    pts.push([base[0] + nx * w * s, base[1] + ny * w * s], [base[0] + nx * h * s, base[1] + ny * h * s])
    return pts
  }
  const f = (n: number) => +n.toFixed(3)
  const pts = [...side(1), [x1, y1] as [number, number], ...side(-1).reverse()]
  return `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`
}
