import { analyse, type Analysed } from './rules'
import { plyOfFen, type TreeNode } from './tree'
import type { Color, Role, Square } from './types'

/** Material imbalance: how many more of each role a side has, and the point balance (+ = white ahead). */
export interface Material {
  readonly white: Readonly<Partial<Record<Role, number>>>
  readonly black: Readonly<Partial<Record<Role, number>>>
  readonly score: number
}

/** Everything a board or panel needs about one position, ready to render. */
export interface PositionView extends Analysed {
  readonly material: Material
  readonly ply: number
  readonly san: string | null
  readonly uci: string | null
  readonly lastMove: { readonly from: Square; readonly to: Square } | null
}

const VALUE: Partial<Record<Role, number>> = { p: 1, n: 3, b: 3, r: 5, q: 9 }

function material(pieces: Analysed['pieces']): Material {
  const count: Record<Color, Partial<Record<Role, number>>> = { white: {}, black: {} }
  for (const { color, role } of pieces.values()) count[color][role] = (count[color][role] ?? 0) + 1
  const white: Partial<Record<Role, number>> = {}
  const black: Partial<Record<Role, number>> = {}
  let score = 0
  for (const role of new Set([...Object.keys(count.white), ...Object.keys(count.black)])) {
    const diff = (count.white[role] ?? 0) - (count.black[role] ?? 0)
    if (diff > 0) white[role] = diff
    if (diff < 0) black[role] = -diff
    score += diff * (VALUE[role] ?? 0)
  }
  return { white, black, score }
}

// shortcut: bounded FIFO cache; switch to LRU if long analysis sessions evict hot positions.
const MAX = 2000
const byFen = new Map<string, Analysed & { material: Material }>()

function staticView(fen: string): Analysed & { material: Material } {
  let v = byFen.get(fen)
  if (!v) {
    const a = analyse(fen)
    v = { ...a, material: material(a.pieces) }
    if (byFen.size >= MAX) byFen.delete(byFen.keys().next().value!)
    byFen.set(fen, v)
  }
  return v
}

const byNode = new WeakMap<TreeNode, PositionView>()

/** One view per tree node: same node, same object, so UIs can compare by identity. */
export function viewOf(node: TreeNode): PositionView {
  let v = byNode.get(node)
  if (!v) {
    v = {
      ...staticView(node.fen),
      ply: node.ply,
      san: node.san,
      uci: node.uci,
      lastMove: node.uci ? { from: node.uci.slice(0, 2), to: node.uci.slice(2, 4) } : null,
    }
    byNode.set(node, v)
  }
  return v
}

/** View of a bare FEN (no last move). */
export const positionOf = (fen: string): PositionView => ({ ...staticView(fen), ply: plyOfFen(fen), san: null, uci: null, lastMove: null })
