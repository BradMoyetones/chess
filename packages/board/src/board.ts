import type { Color, Geometry, MoveInput, Piece, Shape, Square } from '@chess-fw/core'
import { arrowPath, coordsOf, isLight, reconcile, screenOf, squareAtScreen, STANDARD, type Placed } from './geometry'
import { applyTheme, brushes, DEFAULT_THEME, pieceUrl, type BoardTheme, type PieceSet } from './theme'

type Dests = ReadonlyMap<Square, readonly Square[]>

export interface BoardOptions {
  readonly pieceSet: PieceSet
  readonly theme?: BoardTheme
  readonly geometry?: Geometry
  readonly orientation?: Color
  readonly pieces?: ReadonlyMap<Square, Piece>
  /** Where pieces may move now. Missing or null: nothing moves. */
  readonly dests?: Dests | null
  /** Where pieces may be premoved while waiting. */
  readonly premoveDests?: Dests | null
  readonly premoves?: readonly MoveInput[]
  readonly lastMove?: { readonly from: Square; readonly to: Square } | null
  readonly check?: Square | null
  /** Arrows and circles from the app (analysis, hints). Users draw their own with right-click. */
  readonly shapes?: readonly Shape[]
  readonly coordinates?: boolean
  /** Move animation in ms. 0 turns it off; it is always off under prefers-reduced-motion. */
  readonly animation?: number
  /** Promotion choices, in order. */
  readonly promotionRoles?: readonly string[]
  /** Screen-reader text for a square, such as "e4, white knight". */
  readonly describe?: (square: Square, piece: Piece | undefined) => string
  readonly onMove?: (move: MoveInput) => void
  readonly onPremove?: (move: MoveInput) => void
  readonly onPremoveCancel?: () => void
  readonly onShapesChange?: (shapes: readonly Shape[]) => void
  /** Every click or keyboard press on a square, before the board handles it (editors place pieces with it). */
  readonly onSquareClick?: (square: Square) => void
}

export interface Board {
  readonly element: HTMLElement
  /** Updates any options; only what changed is redrawn. */
  set(options: Partial<BoardOptions>): void
  destroy(): void
}

const ROLE_NAMES: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const defaultDescribe = (square: Square, piece: Piece | undefined) =>
  piece ? `${square}, ${piece.color} ${ROLE_NAMES[piece.role] ?? piece.role}` : `${square}, empty`

let boards = 0

export function createBoard(container: HTMLElement, initial: BoardOptions): Board {
  const uid = `cfw${++boards}`
  let o: Required<Omit<BoardOptions, 'theme' | 'onMove' | 'onPremove' | 'onPremoveCancel' | 'onShapesChange' | 'onSquareClick'>> & BoardOptions = {
    theme: DEFAULT_THEME,
    geometry: STANDARD,
    orientation: 'white',
    pieces: new Map(),
    dests: null,
    premoveDests: null,
    premoves: [],
    lastMove: null,
    check: null,
    shapes: [],
    coordinates: true,
    animation: 200,
    promotionRoles: ['q', 'n', 'r', 'b'],
    describe: defaultDescribe,
    ...initial,
  }
  const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const el = document.createElement('div')
  el.tabIndex = 0
  el.setAttribute('role', 'application')
  el.setAttribute('aria-roledescription', 'chessboard')
  el.style.cssText = 'position:relative;width:100%;touch-action:none;user-select:none;-webkit-user-select:none;container-type:inline-size;outline:none'
  const layer = (z: number) => {
    const d = document.createElement('div')
    d.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:${z}`
    el.append(d)
    return d
  }
  const tiles = layer(0)
  const marks = layer(1)
  const coords = layer(2)
  const piecesLayer = layer(3)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'
  el.append(svg)
  const promo = layer(5)
  const live = document.createElement('div')
  live.setAttribute('aria-live', 'polite')
  live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'
  el.append(live)
  el.setAttribute('aria-describedby', (live.id = `${uid}-live`))
  container.append(el)

  // Interaction state, kept out of the options so the app never has to manage it.
  let placed: Placed[] = []
  const nodes = new Map<number, HTMLElement>()
  let nextId = 0
  let instant = false
  let selected: Square | null = null
  let drag: { from: Square; node: HTMLElement; x: number; y: number; moved: boolean; wasSelected: boolean } | null = null
  let userShapes: Shape[] = []
  let drawing: { orig: Square; dest: Square | null; brush: string } | null = null
  let cursor: Square | null = null
  let keyboard = false
  let promotion: { from: Square; to: Square } | null = null

  const g = () => o.geometry
  const box = (sq: Square) => {
    const [x, y] = screenOf(sq, o.orientation, g())
    return `left:${(x * 100) / g().files}%;top:${(y * 100) / g().ranks}%;width:${100 / g().files}%;height:${100 / g().ranks}%`
  }
  const squareAtEvent = (e: { clientX: number; clientY: number }): Square | null => {
    const r = el.getBoundingClientRect()
    return squareAtScreen(Math.floor(((e.clientX - r.left) / r.width) * g().files), Math.floor(((e.clientY - r.top) / r.height) * g().ranks), o.orientation, g())
  }
  const ms = () => (reduceMotion ? 0 : o.animation)
  const place = (node: HTMLElement, sq: Square, animate: boolean) => {
    const [x, y] = screenOf(sq, o.orientation, g())
    node.style.transition = animate && ms() ? `transform ${ms()}ms ease` : 'none'
    node.style.transform = `translate(${x * 100}%,${y * 100}%)`
    node.style.zIndex = ''
  }

  function drawSize(): void {
    el.style.aspectRatio = `${g().files} / ${g().ranks}`
    applyTheme(el, tiles, o.theme ?? DEFAULT_THEME, g())
  }

  function drawCoords(): void {
    coords.replaceChildren()
    if (!o.coordinates) return
    const { files, ranks } = g()
    const label = (sq: Square, text: string, corner: string) => {
      const s = document.createElement('div')
      s.textContent = text
      s.style.cssText = `position:absolute;${box(sq)};display:flex;${corner};padding:1.5%;box-sizing:border-box;font:600 clamp(8px,2.1cqi,15px)/1 system-ui,sans-serif;color:var(--cfw-${isLight(sq) ? 'coordLight' : 'coordDark'})`
      coords.append(s)
    }
    for (let x = 0; x < files; x++) {
      const sq = squareAtScreen(x, ranks - 1, o.orientation, g())!
      label(sq, sq[0]!, 'align-items:flex-end;justify-content:flex-end')
    }
    for (let y = 0; y < ranks; y++) {
      const sq = squareAtScreen(0, y, o.orientation, g())!
      label(sq, sq.slice(1), 'align-items:flex-start;justify-content:flex-start')
    }
  }

  function drawPieces(reposition: boolean): void {
    const { placed: next, removed } = reconcile(placed, o.pieces, () => nextId++)
    for (const p of removed) {
      nodes.get(p.id)?.remove()
      nodes.delete(p.id)
    }
    const before = new Map(placed.map(p => [p.id, p.square]))
    for (const p of next) {
      let node = nodes.get(p.id)
      if (!node) {
        node = document.createElement('div')
        node.style.cssText = `position:absolute;left:0;top:0;width:${100 / g().files}%;height:${100 / g().ranks}%;background:center/contain no-repeat;will-change:transform`
        node.style.backgroundImage = `url("${pieceUrl(o.pieceSet, p.piece)}")`
        piecesLayer.append(node)
        nodes.set(p.id, node)
        place(node, p.square, false)
      } else if (reposition || before.get(p.id) !== p.square) place(node, p.square, !instant && !reposition)
    }
    placed = next
    instant = false
  }

  function restylePieces(): void {
    for (const p of placed) {
      const node = nodes.get(p.id)!
      node.style.width = `${100 / g().files}%`
      node.style.height = `${100 / g().ranks}%`
      node.style.backgroundImage = `url("${pieceUrl(o.pieceSet, p.piece)}")`
    }
  }

  const destsFrom = (sq: Square | null) => (sq ? [...(o.dests?.get(sq) ?? []), ...(o.premoveDests?.get(sq) ?? [])] : [])

  function drawMarks(): void {
    const parts: string[] = []
    const mark = (sq: Square, style: string) => parts.push(`<div style="position:absolute;${box(sq)};${style}"></div>`)
    if (o.lastMove) for (const sq of [o.lastMove.from, o.lastMove.to]) mark(sq, 'background:var(--cfw-lastMove)')
    for (const p of o.premoves) for (const sq of [p.from, p.to]) mark(sq, 'background:var(--cfw-premove)')
    if (o.check) mark(o.check, 'background:radial-gradient(ellipse at center,var(--cfw-check) 0%,transparent 70%)')
    if (selected) mark(selected, 'background:var(--cfw-selected)')
    for (const sq of destsFrom(selected))
      mark(sq, o.pieces.has(sq)
        ? 'background:radial-gradient(transparent 0 79%,var(--cfw-dest) 80%)'
        : 'background:radial-gradient(var(--cfw-dest) 0 19%,transparent 20%)')
    if (cursor && keyboard && document.activeElement === el) mark(cursor, 'box-shadow:inset 0 0 0 3px var(--cfw-cursor)')
    marks.innerHTML = parts.join('')
  }

  function drawShapes(): void {
    const colors = brushes(o.theme ?? DEFAULT_THEME)
    const all = [...o.shapes, ...userShapes, ...(drawing?.dest ? [{ orig: drawing.orig, dest: drawing.dest, brush: drawing.brush }] : [])]
    const defs = Object.entries(colors)
      .map(([b, c]) => `<marker id="${uid}-${b}" orient="auto" markerWidth="4" markerHeight="4" refX="2.05" refY="2"><path d="M0,0V4L3,2Z" fill="${c}"/></marker>`)
      .join('')
    const body = all
      .map(s => {
        const color = colors[s.brush] ?? colors.G!
        const from = screenOf(s.orig, o.orientation, g())
        if (!s.dest || s.dest === s.orig)
          return `<circle cx="${from[0] + 0.5}" cy="${from[1] + 0.5}" r="0.45" fill="none" stroke="${color}" stroke-width="0.07" opacity="0.8"/>`
        const d = arrowPath(from, screenOf(s.dest, o.orientation, g()))
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="0.15" stroke-linejoin="round" opacity="0.8" marker-end="url(#${uid}-${s.brush in colors ? s.brush : 'G'})"/>`
      })
      .join('')
    svg.setAttribute('viewBox', `0 0 ${g().files} ${g().ranks}`)
    svg.innerHTML = `<defs>${defs}</defs>${body}`
  }

  function drawPromotion(): void {
    promo.replaceChildren()
    promo.style.pointerEvents = promotion ? 'auto' : 'none'
    if (!promotion) return
    const color = o.pieces.get(promotion.from)?.color ?? 'white'
    const [x, y0] = screenOf(promotion.to, o.orientation, g())
    const dir = y0 === 0 ? 1 : -1
    promo.style.background = 'rgb(0 0 0 / 0.3)'
    o.promotionRoles.forEach((role, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.setAttribute('aria-label', ROLE_NAMES[role] ?? role)
      const y = y0 + i * dir
      b.style.cssText = `position:absolute;left:${(x * 100) / g().files}%;top:${(y * 100) / g().ranks}%;width:${100 / g().files}%;height:${100 / g().ranks}%;border:0;border-radius:50%;cursor:pointer;background:#fff url("${pieceUrl(o.pieceSet, { color, role })}") center/80% no-repeat;box-shadow:0 2px 8px rgb(0 0 0 / 0.4)`
      b.onpointerdown = e => e.stopPropagation()
      b.onclick = () => {
        const { from, to } = promotion!
        promotion = null
        drawPromotion()
        o.onMove?.({ from, to, promotion: role })
      }
      promo.append(b)
    })
    ;(promo.firstChild as HTMLElement).focus()
  }

  // Puts a dragged piece back on the square the position says it is on (its new one if the move was accepted).
  function settle(node: HTMLElement | undefined): void {
    const p = node && placed.find(q => nodes.get(q.id) === node)
    if (node && p) place(node, p.square, true)
  }

  function attempt(from: Square, to: Square, dragged?: HTMLElement): void {
    const premove = !o.dests?.get(from)?.includes(to)
    const piece = o.pieces.get(from)
    const lastRank = piece?.color === 'white' ? g().ranks - 1 : 0
    const promoting = piece?.role === 'p' && coordsOf(to)[1] === lastRank
    selected = null
    if (premove) o.onPremove?.({ from, to, ...(promoting ? { promotion: 'q' } : {}) })
    else if (promoting) {
      promotion = { from, to }
      drawPromotion()
    } else {
      instant = !!dragged
      o.onMove?.({ from, to })
    }
    settle(dragged)
    drawMarks()
  }

  function announce(sq: Square): void {
    live.textContent = o.describe(sq, o.pieces.get(sq))
  }

  // A click (pointer or keyboard) on a square.
  function press(sq: Square | null): void {
    if (sq) o.onSquareClick?.(sq)
    if (selected && sq && destsFrom(selected).includes(sq)) return attempt(selected, sq)
    if (sq && (o.dests?.has(sq) || o.premoveDests?.has(sq))) selected = sq
    else {
      if (o.premoves.length) o.onPremoveCancel?.()
      selected = null
    }
    drawMarks()
  }

  const brushOf = (e: PointerEvent) => (e.shiftKey && e.altKey ? 'Y' : e.shiftKey ? 'R' : e.altKey ? 'B' : 'G')

  function onPointerDown(e: PointerEvent): void {
    keyboard = false
    if (promotion) {
      promotion = null
      drawPromotion()
      return
    }
    const sq = squareAtEvent(e)
    if (e.button === 2) {
      if (sq) drawing = { orig: sq, dest: null, brush: brushOf(e) }
      return
    }
    if (e.button !== 0) return
    if (userShapes.length) {
      userShapes = []
      o.onShapesChange?.(userShapes)
      drawShapes()
    }
    const wasSelected = selected === sq
    press(sq)
    const node = sq && selected === sq ? nodes.get(placed.find(p => p.square === sq)?.id ?? -1) : undefined
    if (sq && node) {
      el.setPointerCapture(e.pointerId)
      drag = { from: sq, node, x: e.clientX, y: e.clientY, moved: false, wasSelected }
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (drawing) {
      const dest = squareAtEvent(e)
      if (dest !== drawing.dest) {
        drawing.dest = dest
        drawShapes()
      }
      return
    }
    if (!drag) return
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return
    drag.moved = true
    const r = el.getBoundingClientRect()
    const size = r.width / g().files
    drag.node.style.transition = 'none'
    drag.node.style.zIndex = '10'
    drag.node.style.transform = `translate(${e.clientX - r.left - size / 2}px,${e.clientY - r.top - size / 2}px)`
  }

  function onPointerUp(e: PointerEvent): void {
    if (drawing) {
      const { orig, brush } = drawing
      const dest = squareAtEvent(e) ?? orig
      drawing = null
      const key = (s: Shape) => s.orig + (s.dest ?? s.orig)
      const shape: Shape = dest === orig ? { orig, brush } : { orig, dest, brush }
      userShapes = userShapes.some(s => key(s) === key(shape)) ? userShapes.filter(s => key(s) !== key(shape)) : [...userShapes, shape]
      o.onShapesChange?.(userShapes)
      drawShapes()
      return
    }
    if (!drag) return
    const d = drag
    drag = null
    const to = squareAtEvent(e)
    if (d.moved) {
      if (to && to !== d.from && destsFrom(d.from).includes(to)) attempt(d.from, to, d.node)
      else {
        selected = to === d.from ? selected : null
        settle(d.node)
        drawMarks()
      }
    } else if (d.wasSelected && to === d.from) {
      selected = null
      drawMarks()
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    const moves: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    keyboard = true
    if (!cursor) cursor = selected ?? squareAtScreen(Math.floor(g().files / 2), g().ranks - 1, o.orientation, g())
    const step = moves[e.key]
    if (step) {
      const [x, y] = screenOf(cursor!, o.orientation, g())
      cursor = squareAtScreen(x + step[0], y + step[1], o.orientation, g()) ?? cursor
      announce(cursor!)
    } else if (e.key === 'Enter' || e.key === ' ') {
      press(cursor)
      if (selected) announce(selected)
    } else if (e.key === 'Escape') selected = null
    else return
    e.preventDefault()
    drawMarks()
  }

  const onContextMenu = (e: Event) => e.preventDefault()
  const onFocusChange = () => drawMarks()
  el.addEventListener('pointerdown', onPointerDown)
  el.addEventListener('pointermove', onPointerMove)
  el.addEventListener('pointerup', onPointerUp)
  el.addEventListener('pointercancel', onPointerUp)
  el.addEventListener('contextmenu', onContextMenu)
  el.addEventListener('keydown', onKeyDown)
  el.addEventListener('focus', onFocusChange)
  el.addEventListener('blur', onFocusChange)

  el.setAttribute('aria-label', 'Chessboard')
  drawSize()
  drawCoords()
  drawPieces(false)
  drawMarks()
  drawShapes()

  return {
    element: el,
    set(next) {
      const prev = o
      o = { ...o, ...next }
      const changed = (k: keyof BoardOptions) => k in next && next[k] !== prev[k]
      const layout = changed('geometry') || changed('orientation')
      if (changed('geometry') || changed('theme')) drawSize()
      if (layout || changed('coordinates')) drawCoords()
      if (changed('pieceSet') || changed('geometry')) restylePieces()
      if (changed('pieces') || layout) drawPieces(layout)
      // A move the app accepted or replaced ends any selection made on the old position.
      if (changed('pieces')) selected = selected && o.pieces.get(selected) ? selected : null
      if (changed('dests') && selected && !destsFrom(selected).length) selected = null
      drawMarks()
      if (layout || changed('shapes') || changed('theme')) drawShapes()
    },
    destroy() {
      el.remove()
      nodes.clear()
    },
  }
}
