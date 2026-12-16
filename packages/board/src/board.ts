import type { Color, Geometry, MoveInput, Piece, Shape, Square } from '@chess-fw/core'
import { arrowShape, coordsOf, isLight, reconcile, screenOf, squareAtScreen, STANDARD, type Placed } from './geometry'
import { applyTheme, arrowOpacity, arrowStyle, brushes, DEFAULT_THEME, pieceUrl, shapeOpacity, type BoardTheme, type PieceSet } from './theme'

type Dests = ReadonlyMap<Square, readonly Square[]>

/** A result marker on a square (the winner's king, the mated king…): it tints the square, shows its label, then
 *  shrinks to a round badge in the square's corner, as chess.com does at the end of a game. */
export interface Badge {
  readonly square: Square
  readonly color: string
  /** Text shown for a moment, such as "Winner". */
  readonly label?: string
  /** White SVG markup for the badge's icon. */
  readonly icon: string
  /** false: shown in the corner at once, without the tint (a marker while stepping through moves). Default true. */
  readonly animate?: boolean
}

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
  /** Whose pieces the user can pick up even when they have nowhere to go now (off turn, without premoves): they
   *  follow the pointer and go back when dropped, like chess.com. Missing or null: only pieces that can move. */
  readonly grabColor?: Color | 'both' | null
  readonly lastMove?: { readonly from: Square; readonly to: Square } | null
  readonly check?: Square | null
  /** Arrows and circles from the app (analysis, hints). Users draw their own with right-click. */
  readonly shapes?: readonly Shape[]
  /** Files and ranks on two edges: inside the corner squares (true or 'inside'), around the board ('outside', the
   *  host leaves room for them) or none (false). */
  readonly coordinates?: boolean | 'inside' | 'outside'
  /** Animation of click moves and of moves the app makes, in ms. 0 turns it off; it is always off under
   *  prefers-reduced-motion. Dropped pieces never animate. */
  readonly animation?: number
  /** How the user moves pieces: drag or click (default), only drag, or only click a piece and then its square. */
  readonly moveMethod?: 'both' | 'drag' | 'click'
  /** Dots and rings on the squares the selected piece can reach. */
  readonly showDests?: boolean
  /** Highlight the last move's squares. */
  readonly showLastMove?: boolean
  /** Promote to the first of promotionRoles without asking; holding Alt while moving asks anyway (chess.com). */
  readonly autoQueen?: boolean
  /** Promotion choices, in order. */
  readonly promotionRoles?: readonly string[]
  /** Screen-reader text for a square, such as "e4, white knight". */
  readonly describe?: (square: Square, piece: Piece | undefined) => string
  readonly onMove?: (move: MoveInput) => void
  readonly onPremove?: (move: MoveInput) => void
  readonly onPremoveCancel?: () => void
  /** A dragged piece was dropped on another square it cannot go to (the app plays its illegal-move sound). */
  readonly onIllegal?: () => void
  readonly onShapesChange?: (shapes: readonly Shape[]) => void
  /** Every click or keyboard press on a square, before the board handles it (editors place pieces with it). */
  readonly onSquareClick?: (square: Square) => void
  /** A press released on the same square without dragging, or Enter on a square: unlike onSquareClick, a press that
   *  becomes a drag is not a tap (an editor stamps pieces on taps and still lets pieces be dragged). */
  readonly onSquareTap?: (square: Square) => void
  /** A piece dragged off the board was dropped outside it. When set, the board takes the piece off at once (an
   *  editor); the app keeps it off by updating pieces. Missing: the piece goes back to its square. */
  readonly onDropOff?: (from: Square) => void
  /** A piece dragged in with dragNew() was dropped on a square. */
  readonly onDrop?: (drop: { readonly piece: Piece; readonly to: Square }) => void
  /** When set, a right-click on a square calls it instead of drawing arrows and circles (an editor removes pieces). */
  readonly onRightClick?: (square: Square) => void
  /** End-of-game markers. A new one animates in; one already shown stays put. */
  readonly badges?: readonly Badge[]
  /** Squares tinted in their own color under the pieces, such as a wrong puzzle move. */
  readonly marks?: readonly { readonly square: Square; readonly color: string }[]
}

export interface Board {
  readonly element: HTMLElement
  /** Updates any options; only what changed is redrawn. */
  set(options: Partial<BoardOptions>): void
  /** Starts dragging a piece that is not on the board (an editor's spare pieces) from a pointerdown elsewhere: it
   *  follows the pointer and, dropped on a square, calls onDrop. Dropped outside, nothing happens. */
  dragNew(piece: Piece, event: PointerEvent): void
  destroy(): void
}

const ROLE_NAMES: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const defaultDescribe = (square: Square, piece: Piece | undefined) =>
  piece ? `${square}, ${piece.color} ${ROLE_NAMES[piece.role] ?? piece.role}` : `${square}, empty`

let boards = 0
const ARROW = 'Y'
const SQUARE = 'R'

export function createBoard(container: HTMLElement, initial: BoardOptions): Board {
  const uid = `cfw${++boards}`
  let o: Required<Omit<BoardOptions, 'theme' | 'onMove' | 'onPremove' | 'onPremoveCancel' | 'onIllegal' | 'onShapesChange' | 'onSquareClick' | 'onSquareTap' | 'onDropOff' | 'onDrop' | 'onRightClick'>> & BoardOptions = {
    theme: DEFAULT_THEME,
    geometry: STANDARD,
    orientation: 'white',
    pieces: new Map(),
    dests: null,
    premoveDests: null,
    premoves: [],
    grabColor: null,
    lastMove: null,
    check: null,
    shapes: [],
    coordinates: true,
    animation: 200,
    moveMethod: 'both',
    showDests: true,
    showLastMove: true,
    autoQueen: false,
    badges: [],
    marks: [],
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
  // Highlighted squares sit under the pieces, like chess.com; arrows go over them
  const under = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  under.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'
  under.setAttribute('preserveAspectRatio', 'none')
  under.setAttribute('shape-rendering', 'crispEdges')
  el.append(under)
  const piecesLayer = layer(2)
  // Above the pieces, like lichess: large sets would otherwise hide the corner labels
  const coords = layer(3)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'
  el.append(svg)
  const badgeLayer = layer(4)
  const badgeNodes = new Map<string, HTMLElement>()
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
  let drawing: { orig: Square; brush: string | null } | null = null
  let hover: Square | null = null
  let dropping = false
  let tap: Square | null = null
  let cursor: Square | null = null
  let keyboard = false
  let alt = false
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
    const outside = o.coordinates === 'outside'
    const font = 'font:600 clamp(8px,2.1cqi,15px)/1 system-ui,sans-serif'
    const label = (sq: Square, text: string, corner: string) => {
      const s = document.createElement('div')
      s.textContent = text
      s.style.cssText = `position:absolute;${box(sq)};display:flex;${corner};padding:1.5%;box-sizing:border-box;${font};color:var(--cfw-${isLight(sq) ? 'coordLight' : 'coordDark'})`
      coords.append(s)
    }
    // Outside: letters under the board and numbers to its left, centered on their file or rank
    const edge = (style: string, text: string) => {
      const s = document.createElement('div')
      s.textContent = text
      s.style.cssText = `position:absolute;display:flex;align-items:center;justify-content:center;${style};${font};color:var(--cfw-coordOutside);opacity:0.7`
      coords.append(s)
    }
    for (let x = 0; x < files; x++) {
      const sq = squareAtScreen(x, ranks - 1, o.orientation, g())!
      if (outside) edge(`left:${(x * 100) / files}%;width:${100 / files}%;top:100%;height:4cqi`, sq[0]!)
      else label(sq, sq[0]!, 'align-items:flex-end;justify-content:flex-end')
    }
    for (let y = 0; y < ranks; y++) {
      const sq = squareAtScreen(0, y, o.orientation, g())!
      if (outside) edge(`top:${(y * 100) / ranks}%;height:${100 / ranks}%;right:100%;width:4cqi`, sq.slice(1))
      else label(sq, sq.slice(1), 'align-items:flex-start;justify-content:flex-start')
    }
  }

  function pieceNode(piece: Piece): HTMLElement {
    const node = document.createElement('div')
    node.style.cssText = `position:absolute;left:0;top:0;width:${100 / g().files}%;height:${100 / g().ranks}%;background:center/contain no-repeat;will-change:transform`
    node.style.backgroundImage = `url("${pieceUrl(o.pieceSet, piece)}")`
    piecesLayer.append(node)
    return node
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
        node = pieceNode(p.piece)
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

  // Fills and borders of whole squares go in SVG with crisp edges, like the squares themselves: with a fractional
  // square size (757 / 8), a div rounds its edges differently and leaves a 1px seam of the square's colour
  const crisp = (shapes: string[]) =>
    shapes.length ? `<svg viewBox="0 0 ${g().files} ${g().ranks}" preserveAspectRatio="none" shape-rendering="crispEdges" style="position:absolute;inset:0;width:100%;height:100%">${shapes.join('')}</svg>` : ''

  function drawMarks(): void {
    const fills: string[] = []
    const parts: string[] = []
    const borders: string[] = []
    const fill = (sq: Square, color: string) => {
      const [x, y] = screenOf(sq, o.orientation, g())
      fills.push(`<rect x="${x}" y="${y}" width="1" height="1" style="fill:${color}"/>`)
    }
    // A frame inside the square, w in squares
    const frame = (sq: Square, w: number, color: string) => {
      const [x, y] = screenOf(sq, o.orientation, g())
      borders.push(`<path fill-rule="evenodd" style="fill:${color}" d="M${x} ${y}h1v1h-1zM${x + w} ${y + w}v${1 - 2 * w}h${1 - 2 * w}v${2 * w - 1}z"/>`)
    }
    const mark = (sq: Square, style: string) => parts.push(`<div style="position:absolute;${box(sq)};${style}"></div>`)
    const last = o.lastMove && o.showLastMove ? [o.lastMove.from, o.lastMove.to] : []
    for (const sq of last) fill(sq, 'var(--cfw-lastMove)')
    for (const m of o.marks) fill(m.square, m.color)
    for (const p of o.premoves) for (const sq of [p.from, p.to]) fill(sq, 'var(--cfw-premove)')
    if (o.check) mark(o.check, 'background:radial-gradient(ellipse at center,var(--cfw-check) 0%,transparent 70%)')
    // Selecting a square of the last move does not stack a second yellow on it
    if (selected && !last.includes(selected)) fill(selected, 'var(--cfw-selected)')
    if (o.showDests) for (const sq of destsFrom(selected))
      mark(sq, o.pieces.has(sq)
        ? 'background:radial-gradient(circle closest-side,transparent 0 84%,var(--cfw-dest) 85% 100%,transparent 101%)'
        : 'background:radial-gradient(circle closest-side,var(--cfw-dest) 0 32%,transparent 33%)')
    // 0.66% of the board's width, as before; the keyboard cursor stays 3px
    if (hover && (drag?.moved || dropping)) frame(hover, 0.0066 * g().files, 'var(--cfw-hover)')
    if (cursor && keyboard && document.activeElement === el) frame(cursor, 3 / (el.clientWidth / g().files || 60), 'var(--cfw-cursor)')
    marks.innerHTML = crisp(fills) + parts.join('') + crisp(borders)
  }

  function drawShapes(): void {
    const theme = o.theme ?? DEFAULT_THEME
    const colors = brushes(theme)
    const style = arrowStyle(theme)
    const opacity = shapeOpacity(theme)
    // Like chess.com, the arrow being drawn appears only on release
    const all = [...o.shapes, ...userShapes]
    const squares = all.filter(s => !s.dest || s.dest === s.orig)
    const arrows = all.filter(s => s.dest && s.dest !== s.orig)
    const color = (s: Shape) => colors[s.brush] ?? colors[ARROW]!
    const viewBox = `0 0 ${g().files} ${g().ranks}`
    under.setAttribute('viewBox', viewBox)
    under.innerHTML = squares.map(s => {
      const [x, y] = screenOf(s.orig, o.orientation, g())
      return `<rect x="${x}" y="${y}" width="1" height="1" fill="${color(s)}" opacity="${opacity}"/>`
    }).join('')
    svg.setAttribute('viewBox', viewBox)
    const arrowAlpha = arrowOpacity(theme)
    svg.innerHTML = arrows.map(s => `<path d="${arrowShape(screenOf(s.orig, o.orientation, g()), screenOf(s.dest!, o.orientation, g()), style)}" fill="${color(s)}" opacity="${arrowAlpha}"/>`).join('')
  }

  // chess.com's timing: 0.3 s in, 0.7 s hold, 0.3 s to the corner. Sizes are fractions of a square.
  function drawBadges(animate: boolean): void {
    const key = (b: Badge) => `${b.square}|${b.color}|${b.label ?? ''}`
    const wanted = new Map(o.badges.map(b => [key(b), b]))
    for (const [k, node] of badgeNodes) if (!wanted.has(k)) { node.remove(); badgeNodes.delete(k) }
    for (const [k, b] of wanted) {
      if (badgeNodes.has(k)) continue
      const [x, y] = screenOf(b.square, o.orientation, g())
      const top = y === 0, right = x === g().files - 1
      const sq = `(100cqi / ${g().files})`
      const cx = right ? '81.25%' : '95%', cy = top ? '18.75%' : '5%'
      const shift = right ? '-100%' : '-50%'
      const node = document.createElement('div')
      node.style.cssText = `position:absolute;${box(b.square)};pointer-events:none`
      node.innerHTML =
        `<div data-tint style="position:absolute;inset:0;background:${b.color};opacity:0"></div>` +
        `<div data-dot style="position:absolute;left:${cx};top:${cy};width:37.5%;height:37.5%;border-radius:50%;background:${b.color};box-shadow:0 1px rgb(0 0 0 / 0.35);transform:translate(-50%,-50%);opacity:0"></div>` +
        `<div data-icon style="position:absolute;left:50%;top:62.5%;width:70%;height:70%;transform:translate(-50%,-50%);filter:drop-shadow(0 1px rgb(0 0 0 / 0.35));opacity:0">${b.icon}</div>` +
        (b.label
          ? `<div data-text style="position:absolute;left:${right ? '100%' : cx};top:${top ? `calc(${sq} * 15 / 82.5)` : cy};transform:translate(${shift},-50%);transform-origin:${right ? '100% 50%' : '50% 50%'};white-space:nowrap;background:#fff;color:${b.color};font:700 calc(${sq} * 18 / 82.5)/calc(${sq} * 30 / 82.5) system-ui,sans-serif;padding:0 calc(${sq} * 14 / 82.5);border-radius:500px;box-shadow:0 1px rgb(0 0 0 / 0.35);opacity:0">${b.label}</div>`
          : '')
      badgeLayer.append(node)
      badgeNodes.set(k, node)
      const play = animate && b.animate !== false && !reduceMotion
      const ease = 'cubic-bezier(0, 0, 0.2, 1)'
      const first = { duration: play ? 300 : 0, fill: 'forwards' as const, easing: ease }
      const late = { delay: play ? 700 : 0, duration: play ? 300 : 0, fill: 'forwards' as const, easing: ease }
      const part = (name: string) => node.querySelector<HTMLElement>(`[data-${name}]`)!
      const then = (a: Animation, next: () => void) => void a.finished.then(next, () => {})
      then(part('tint').animate([{ opacity: 0 }, { opacity: 0.8 }], first), () => part('tint').animate([{ opacity: 0.8 }, { opacity: 0 }], late))
      then(part('icon').animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], first), () =>
        part('icon').animate([{ opacity: 1, left: '50%', top: '62.5%', transform: 'translate(-50%,-50%)' }, { opacity: 1, left: cx, top: `calc(${cy} + 1%)`, transform: 'translate(-50%,-50%) scale(0.55)' }], late))
      part('dot').animate([{ opacity: 0, transform: 'translate(-50%,-50%) scaleX(2.13)' }, { opacity: 1, transform: 'translate(-50%,-50%) scaleX(1)' }], { ...late, delay: play ? 1000 : 0 })
      if (b.label) then(part('text').animate([{ opacity: 0, marginTop: '20%' }, { opacity: 1, marginTop: '0%' }], first), () =>
        part('text').animate([{ opacity: 1, transform: `translate(${shift},-50%)` }, { opacity: 0, transform: `translate(${shift},-50%) scaleX(0)` }], late))
    }
  }

  function drawPromotion(): void {
    promo.replaceChildren()
    promo.style.pointerEvents = promotion ? 'auto' : 'none'
    promo.style.background = promotion ? 'rgba(0,0,0,0.3)' : ''
    if (!promotion) return
    const color = o.pieces.get(promotion.from)?.color ?? 'white'
    const [x, y0] = screenOf(promotion.to, o.orientation, g())
    const dir = y0 === 0 ? 1 : -1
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
  // A dropped or cancelled piece lands at once, like chess.com: only click moves and the app's moves slide
  function settle(node: HTMLElement | undefined): void {
    const p = node && placed.find(q => nodes.get(q.id) === node)
    if (node && p) place(node, p.square, false)
  }

  function attempt(from: Square, to: Square, dragged?: HTMLElement): void {
    const premove = !o.dests?.get(from)?.includes(to)
    const piece = o.pieces.get(from)
    const lastRank = piece?.color === 'white' ? g().ranks - 1 : 0
    const promoting = piece?.role === 'p' && coordsOf(to)[1] === lastRank
    selected = null
    if (premove) o.onPremove?.({ from, to, ...(promoting ? { promotion: 'q' } : {}) })
    else if (promoting && !(o.autoQueen && !alt)) {
      promotion = { from, to }
      drawPromotion()
    } else {
      instant = !!dragged
      o.onMove?.({ from, to, ...(promoting ? { promotion: o.promotionRoles[0]! } : {}) })
    }
    settle(dragged)
    drawMarks()
  }

  function announce(sq: Square): void {
    live.textContent = o.describe(sq, o.pieces.get(sq))
  }

  const grabbable = (sq: Square) => {
    const color = o.pieces.get(sq)?.color
    return !!color && (o.grabColor === 'both' || o.grabColor === color)
  }

  // A click (pointer or keyboard) on a square.
  function press(sq: Square | null): void {
    if (sq) o.onSquareClick?.(sq)
    if (selected && sq && o.moveMethod !== 'drag' && destsFrom(selected).includes(sq)) return attempt(selected, sq)
    if (sq && (o.dests?.has(sq) || o.premoveDests?.has(sq) || grabbable(sq))) selected = sq
    else {
      if (o.premoves.length) o.onPremoveCancel?.()
      selected = null
    }
    drawMarks()
  }

  // Right-click: orange arrows and red squares by default; Shift green, Ctrl red, Alt blue
  const brushOf = (e: PointerEvent): string | null => (e.shiftKey ? 'G' : e.ctrlKey ? 'R' : e.altKey ? 'B' : null)

  function onPointerDown(e: PointerEvent): void {
    keyboard = false
    alt = e.altKey
    if (promotion) {
      promotion = null
      drawPromotion()
      return
    }
    const sq = squareAtEvent(e)
    if (e.button === 2) {
      if (sq && o.onRightClick) o.onRightClick(sq)
      else if (sq) drawing = { orig: sq, brush: brushOf(e) }
      return
    }
    if (e.button !== 0) return
    tap = sq
    if (userShapes.length) {
      userShapes = []
      o.onShapesChange?.(userShapes)
      drawShapes()
    }
    const wasSelected = selected === sq
    press(sq)
    const node = sq && selected === sq ? nodes.get(placed.find(p => p.square === sq)?.id ?? -1) : undefined
    if (sq && node && o.moveMethod !== 'click') {
      el.setPointerCapture(e.pointerId)
      drag = { from: sq, node, x: e.clientX, y: e.clientY, moved: false, wasSelected }
      follow(node, e)
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (drawing || !drag) return
    follow(drag.node, e)
    // Under 4px it is still a click on the piece (select it, or unselect it on a second click)
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return
    drag.moved = true
    tap = null
    const over = squareAtEvent(e)
    if (over !== hover) {
      hover = over
      drawMarks()
    }
  }

  // The grabbed piece is centred on the pointer from the press on, like chess.com
  function follow(node: HTMLElement, e: PointerEvent): void {
    const r = el.getBoundingClientRect()
    const size = r.width / g().files
    node.style.transition = 'none'
    node.style.zIndex = '10'
    node.style.transform = `translate(${e.clientX - r.left - size / 2}px,${e.clientY - r.top - size / 2}px)`
  }

  function onPointerUp(e: PointerEvent): void {
    if (drawing) {
      const { orig, brush } = drawing
      const dest = squareAtEvent(e) ?? orig
      drawing = null
      const key = (s: Shape) => s.orig + (s.dest ?? s.orig)
      const shape: Shape = dest === orig ? { orig, brush: brush ?? SQUARE } : { orig, dest, brush: brush ?? ARROW }
      userShapes = userShapes.some(s => key(s) === key(shape)) ? userShapes.filter(s => key(s) !== key(shape)) : [...userShapes, shape]
      o.onShapesChange?.(userShapes)
      drawShapes()
      return
    }
    const tapped = tap
    tap = null
    if (tapped && e.type === 'pointerup' && squareAtEvent(e) === tapped) o.onSquareTap?.(tapped)
    if (!drag) return
    alt = e.altKey
    const d = drag
    drag = null
    hover = null
    const to = squareAtEvent(e)
    const dropOff = o.onDropOff
    if (d.moved && !to && dropOff) {
      // Off the board in an editor: the piece goes at once, without flying back first
      const pieces = new Map(o.pieces)
      pieces.delete(d.from)
      o = { ...o, pieces }
      selected = null
      drawPieces(false)
      drawMarks()
      dropOff(d.from)
      return
    }
    if (d.moved) {
      if (to && to !== d.from && destsFrom(d.from).includes(to)) attempt(d.from, to, d.node)
      else {
        if (to && to !== d.from) o.onIllegal?.()
        selected = to === d.from ? selected : null
        settle(d.node)
        drawMarks()
      }
    } else {
      settle(d.node)
      if (d.wasSelected && to === d.from) {
        selected = null
        drawMarks()
      }
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    alt = e.altKey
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
      if (cursor) o.onSquareTap?.(cursor)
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
  drawBadges(true)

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
      // A new layout puts the badges already shown in their new place, without replaying them
      if (layout) {
        for (const node of badgeNodes.values()) node.remove()
        badgeNodes.clear()
        drawBadges(false)
      } else if (changed('badges')) drawBadges(true)
    },
    dragNew(piece, e) {
      const node = pieceNode(piece)
      follow(node, e)
      dropping = true
      const move = (ev: PointerEvent) => {
        follow(node, ev)
        const over = squareAtEvent(ev)
        if (over !== hover) {
          hover = over
          drawMarks()
        }
      }
      const end = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        node.remove()
        dropping = false
        hover = null
        drawMarks()
        const to = ev.type === 'pointerup' ? squareAtEvent(ev) : null
        if (to) o.onDrop?.({ piece, to })
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    },
    destroy() {
      el.remove()
      nodes.clear()
    },
  }
}
