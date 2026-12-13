import { parsePgn, writePgn, type Headers } from './pgn'
import { viewOf, type PositionView } from './position'
import { applyMove, START_FEN } from './rules'
import { createStore, type Emitter, type Readable } from './store'
import { addChild, createRoot, idOf, isMainline, mainlinePath, nodeAt, parentPath, promoteAt, removeAt, updateAt, type Path, type TreeNode } from './tree'
import type { MoveInput, MoveResult, PlayedMove, Shape } from './types'
import type { NavigateTarget } from './game'

export interface AnalysisSnapshot {
  readonly version: number
  readonly tree: TreeNode
  readonly path: Path
  readonly viewed: PositionView
  /** Whether the viewed node is on the main line. */
  readonly mainline: boolean
  readonly headers: Headers
}

export interface AnalysisEvents {
  move: { readonly move: PlayedMove; readonly path: Path }
}

export interface Analysis extends Readable<AnalysisSnapshot>, Emitter<AnalysisEvents> {
  /** Plays for the side to move at the viewed node, creating a variation if needed. */
  move(input: MoveInput | string): MoveResult
  navigate(target: NavigateTarget): void
  promote(path: Path): void
  remove(path: Path): void
  setComment(path: Path, text: string | null): void
  setNags(path: Path, nags: readonly number[]): void
  setShapes(path: Path, shapes: readonly Shape[]): void
  load(options: { fen?: string; pgn?: string }): void
  pgn(): string
  dispose(): void
}

type State = Omit<AnalysisSnapshot, 'version'>

export function createAnalysis(options: { fen?: string; pgn?: string; headers?: Headers } = {}): Analysis {
  const derive = (tree: TreeNode, path: Path, headers: Headers): State => ({
    tree,
    path,
    headers,
    viewed: viewOf(nodeAt(tree, path)!),
    mainline: isMainline(tree, path),
  })
  const initial = (o: { fen?: string; pgn?: string; headers?: Headers }): State => {
    const { tree, headers } = o.pgn ? parsePgn(o.pgn) : { tree: createRoot(o.fen ?? START_FEN), headers: {} }
    return derive(tree, '', { ...headers, ...o.headers })
  }
  const store = createStore<AnalysisSnapshot, AnalysisEvents>(initial(options))
  const get = store.getSnapshot
  const edit = (path: Path, fn: (n: TreeNode) => TreeNode) => {
    const s = get()
    if (nodeAt(s.tree, path)) store.commit(derive(updateAt(s.tree, path, fn), s.path, s.headers))
  }

  return {
    getSnapshot: get,
    subscribe: store.subscribe,
    on: store.on,

    move(input) {
      const s = get()
      const played = applyMove(s.viewed.fen, input)
      if (typeof played === 'string') return { ok: false, reason: played }
      const child: TreeNode = { id: idOf(played.uci), ply: s.viewed.ply + 1, fen: played.fen, san: played.san, uci: played.uci, children: [] }
      const path = s.path + child.id
      store.commit(derive(addChild(s.tree, s.path, child), path, s.headers), [['move', { move: played, path }]])
      return { ok: true, move: played, path }
    },

    navigate(target) {
      const s = get()
      let path = target
      if (target === 'first') path = ''
      else if (target === 'last') path = mainlinePath(s.tree, s.path)
      else if (target === 'prev') path = parentPath(s.path)
      else if (target === 'next') path = s.path + (nodeAt(s.tree, s.path)?.children[0]?.id ?? '')
      if (path !== s.path && nodeAt(s.tree, path)) store.commit(derive(s.tree, path, s.headers))
    },

    promote(path) {
      const s = get()
      if (nodeAt(s.tree, path)) store.commit(derive(promoteAt(s.tree, path), s.path, s.headers))
    },

    remove(path) {
      const s = get()
      if (!path || !nodeAt(s.tree, path)) return
      // Viewing a removed node would point nowhere: step back to its parent.
      const viewing = s.path.startsWith(path) ? parentPath(path) : s.path
      store.commit(derive(removeAt(s.tree, path), viewing, s.headers))
    },

    setComment: (path, text) =>
      edit(path, n => {
        const { comments: _, ...rest } = n
        return text ? { ...rest, comments: [text] } : rest
      }),
    setNags: (path, nags) => edit(path, n => ({ ...n, nags })),
    setShapes: (path, shapes) => edit(path, n => ({ ...n, shapes })),

    load: o => store.commit(initial(o)),
    pgn: () => writePgn(get().tree, get().headers),
    dispose: store.clear,
  }
}
