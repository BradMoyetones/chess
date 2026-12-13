import type { Evaluation, Shape } from './types'

/**
 * Immutable move tree. `children[0]` is the main line, the rest are variations.
 * Editing copies only the nodes along the edited path, so untouched subtrees keep their identity.
 */
export interface TreeNode {
  /** Two characters derived from the move; '' for the root. */
  readonly id: string
  /** Half-moves played since the standard start, as in FEN. */
  readonly ply: number
  readonly fen: string
  readonly san: string | null
  readonly uci: string | null
  readonly children: readonly TreeNode[]
  readonly comments?: readonly string[]
  readonly nags?: readonly number[]
  /** Mover's remaining time after this move, in ms (PGN `[%clk]`). */
  readonly clock?: number
  readonly eval?: Evaluation
  readonly shapes?: readonly Shape[]
}

/** Concatenated node ids from the root. '' is the root. */
export type Path = string

export const plyOfFen = (fen: string): number => {
  const [, turn, , , , full] = fen.split(' ')
  return (Number(full ?? 1) - 1) * 2 + (turn === 'b' ? 1 : 0)
}

export const createRoot = (fen: string): TreeNode => ({ id: '', ply: plyOfFen(fen), fen, san: null, uci: null, children: [] })

const sqIndex = (s: string): number => (s.charCodeAt(0) - 97) + (Number(s.slice(1)) - 1) * 8
const PROMO = ['', 'q', 'r', 'b', 'n']
const chr = (n: number): string => String.fromCharCode(35 + n)

/** Stable id for a move: from-square char + to-square char (with the promotion folded in). */
export const idOf = (uci: string): string =>
  chr(sqIndex(uci.slice(0, 2))) + chr(sqIndex(uci.slice(2, 4)) + 64 * Math.max(0, PROMO.indexOf(uci.slice(4))))

export const parentPath = (path: Path): Path => path.slice(0, -2)

export function nodeAt(root: TreeNode, path: Path): TreeNode | undefined {
  let node: TreeNode | undefined = root
  for (let i = 0; node && i < path.length; i += 2) {
    const id = path.slice(i, i + 2)
    node = node.children.find(c => c.id === id)
  }
  return node
}

/** Nodes from the root to `path`, both included. */
export function lineTo(root: TreeNode, path: Path): TreeNode[] {
  const line = [root]
  for (let i = 0; i < path.length; i += 2) {
    const next = line[line.length - 1]!.children.find(c => c.id === path.slice(i, i + 2))
    if (!next) break
    line.push(next)
  }
  return line
}

export function mainlinePath(root: TreeNode, from: Path = ''): Path {
  let path = from
  let node = nodeAt(root, from)
  while (node?.children[0]) {
    node = node.children[0]
    path += node.id
  }
  return path
}

export const isMainline = (root: TreeNode, path: Path): boolean =>
  lineTo(root, path).every((n, i, line) => i === 0 || line[i - 1]!.children[0] === n)

/** Returns a new root with `fn` applied to the node at `path`. */
export function updateAt(root: TreeNode, path: Path, fn: (node: TreeNode) => TreeNode): TreeNode {
  if (path === '') return fn(root)
  const id = path.slice(0, 2)
  const i = root.children.findIndex(c => c.id === id)
  if (i < 0) return root
  const children = root.children.slice()
  children[i] = updateAt(root.children[i]!, path.slice(2), fn)
  return { ...root, children }
}

/** Adds `child` under `path`, or keeps the existing child with the same move. */
export function addChild(root: TreeNode, path: Path, child: TreeNode): TreeNode {
  return updateAt(root, path, node => (node.children.some(c => c.id === child.id) ? node : { ...node, children: [...node.children, child] }))
}

export function removeAt(root: TreeNode, path: Path): TreeNode {
  if (path === '') return root
  const id = path.slice(-2)
  return updateAt(root, parentPath(path), node => ({ ...node, children: node.children.filter(c => c.id !== id) }))
}

/** Makes every node on `path` the first child of its parent, so the path becomes the main line. */
export function promoteAt(root: TreeNode, path: Path): TreeNode {
  let out = root
  for (let i = 2; i <= path.length; i += 2) {
    const id = path.slice(i - 2, i)
    out = updateAt(out, path.slice(0, i - 2), node => ({
      ...node,
      children: [...node.children.filter(c => c.id === id), ...node.children.filter(c => c.id !== id)],
    }))
  }
  return out
}
