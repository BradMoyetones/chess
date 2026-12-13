import { applyMove, START_FEN } from './rules'
import { addChild, createRoot, idOf, nodeAt, parentPath, updateAt, type Path, type TreeNode } from './tree'
import type { Evaluation, Shape } from './types'

export type Headers = Readonly<Record<string, string>>

export interface PgnGame {
  readonly headers: Headers
  readonly tree: TreeNode
}

const NAG_SYMBOLS: Record<string, number> = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 }

export class PgnError extends Error {}

function parseClock(s: string): number {
  const parts = s.split(':').map(Number)
  return Math.round(parts.reduce((acc, n) => acc * 60 + n, 0) * 1000)
}

function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 100)) / 10
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const sec = s % 1 ? s.toFixed(1).padStart(4, '0') : String(s).padStart(2, '0')
  return `${h}:${String(m).padStart(2, '0')}:${sec}`
}

/** Splits a comment into its text and the embedded `[%cmd ...]` annotations. */
function parseComment(raw: string): Pick<TreeNode, 'clock' | 'eval' | 'shapes'> & { text: string } {
  const out: { text: string; clock?: number; eval?: Evaluation; shapes?: Shape[] } = { text: '' }
  out.text = raw
    .replace(/\[%(\w+)\s+([^\]]*)\]/g, (_, cmd: string, arg: string) => {
      arg = arg.trim()
      if (cmd === 'clk') out.clock = parseClock(arg)
      else if (cmd === 'eval') {
        const v = arg.split(',')[0]!
        out.eval = v.startsWith('#') ? { mate: Number(v.slice(1)) } : { cp: Math.round(Number(v) * 100) }
      } else if (cmd === 'cal' || cmd === 'csl')
        for (const s of arg.split(',').map(x => x.trim()).filter(Boolean))
          (out.shapes ??= []).push({ brush: s[0]!, orig: s.slice(1, 3), ...(s.length >= 5 ? { dest: s.slice(3, 5) } : {}) })
      else return `[%${cmd} ${arg}]`
      return ''
    })
    .replace(/\s+/g, ' ')
    .trim()
  return out
}

/** Parses the first game of a PGN text, with variations, comments and NAGs. Throws PgnError on illegal moves. */
export function parsePgn(text: string): PgnGame {
  const headers: Record<string, string> = {}
  const body = text.replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, k: string, v: string) => {
    headers[k] = v.replace(/\\(.)/g, '$1')
    return ''
  })
  let tree = createRoot(headers.FEN ?? START_FEN)
  let current: Path = ''
  const stack: Path[] = []
  const annotate = (fn: (n: TreeNode) => TreeNode) => (tree = updateAt(tree, current, fn))
  const token = /\{([^}]*)\}|;[^\n]*|\$(\d+)|(\()|(\))|(1-0|0-1|1\/2-1\/2|\*)|\d+\.+|([^\s(){};$]+)/g

  for (let m; (m = token.exec(body)); ) {
    const [, comment, nag, open, close, result, san] = m
    if (comment !== undefined) {
      const c = parseComment(comment)
      annotate(n => ({
        ...n,
        ...(c.text ? { comments: [...(n.comments ?? []), c.text] } : {}),
        ...(c.clock !== undefined ? { clock: c.clock } : {}),
        ...(c.eval ? { eval: c.eval } : {}),
        ...(c.shapes ? { shapes: [...(n.shapes ?? []), ...c.shapes] } : {}),
      }))
    } else if (nag) annotate(n => ({ ...n, nags: [...(n.nags ?? []), Number(nag)] }))
    else if (open) {
      stack.push(current)
      current = parentPath(current)
    } else if (close) current = stack.pop() ?? current
    else if (result) {
      if (stack.length === 0) break
    } else if (san) {
      const suffix = /[!?]+$/.exec(san)?.[0]
      const move = suffix ? san.slice(0, -suffix.length) : san
      const parent = nodeAt(tree, current)!
      const played = applyMove(parent.fen, move)
      if (typeof played === 'string') throw new PgnError(`Illegal move "${san}" after ply ${parent.ply}`)
      const child: TreeNode = { id: idOf(played.uci), ply: parent.ply + 1, fen: played.fen, san: played.san, uci: played.uci, children: [] }
      tree = addChild(tree, current, child)
      current += child.id
      if (suffix && NAG_SYMBOLS[suffix]) annotate(n => ({ ...n, nags: [...(n.nags ?? []), NAG_SYMBOLS[suffix]!] }))
    }
  }
  return { headers, tree }
}

const ORDER = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result']

function commentOf(n: TreeNode): string {
  const parts = [...(n.comments ?? [])]
  if (n.clock !== undefined) parts.push(`[%clk ${formatClock(n.clock)}]`)
  if (n.eval) parts.push(`[%eval ${'mate' in n.eval ? '#' + n.eval.mate : (n.eval.cp / 100).toFixed(2)}]`)
  const arrows = n.shapes?.filter(s => s.dest).map(s => s.brush + s.orig + s.dest)
  const circles = n.shapes?.filter(s => !s.dest).map(s => s.brush + s.orig)
  if (arrows?.length) parts.push(`[%cal ${arrows.join(',')}]`)
  if (circles?.length) parts.push(`[%csl ${circles.join(',')}]`)
  return parts.length ? `{ ${parts.join(' ')} }` : ''
}

function moveText(n: TreeNode, forceNumber: boolean): string {
  const white = n.ply % 2 === 1
  const num = Math.ceil(n.ply / 2)
  const prefix = white ? `${num}. ` : forceNumber ? `${num}... ` : ''
  return [prefix + n.san, ...(n.nags ?? []).map(x => '$' + x), commentOf(n)].filter(Boolean).join(' ')
}

function line(from: TreeNode, forceNumber: boolean): string[] {
  const out: string[] = []
  let node = from
  let force = forceNumber
  while (node.children.length) {
    const [main, ...variations] = node.children as [TreeNode, ...TreeNode[]]
    out.push(moveText(main, force))
    for (const v of variations) out.push(`(${[moveText(v, true), ...line(v, false)].join(' ')})`)
    force = variations.length > 0 || commentOf(main) !== ''
    node = main
  }
  return out
}

/** Writes a PGN with headers, variations, comments, NAGs and `[%clk]`/`[%eval]`/`[%cal]`/`[%csl]`. */
export function writePgn(tree: TreeNode, headers: Headers = {}): string {
  const all: Record<string, string> = { Result: '*', ...headers }
  if (tree.fen !== START_FEN) Object.assign(all, { SetUp: '1', FEN: tree.fen })
  const keys = [...ORDER.filter(k => k in all), ...Object.keys(all).filter(k => !ORDER.includes(k))]
  const head = keys.map(k => `[${k} "${all[k]!.replace(/[\\"]/g, '\\$&')}"]`).join('\n')
  const moves = [commentOf(tree), ...line(tree, tree.ply % 2 === 1), all.Result].filter(Boolean).join(' ')
  return `${head}\n\n${moves}\n`
}
