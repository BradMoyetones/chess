import type { Geometry, Piece } from '@chess-fw/core'
import { DEFAULT_ARROW, type ArrowStyle } from './geometry'

/** Colors for everything drawn over the squares. Any CSS color. */
export interface Overlays {
  readonly lastMove?: string
  readonly selected?: string
  readonly dest?: string
  readonly check?: string
  readonly premove?: string
  readonly cursor?: string
  /** Outline of the square under a dragged piece. */
  readonly hover?: string
  /** Coordinates on light and dark squares. Plain-color boards default to the other square's color. */
  readonly coordLight?: string
  readonly coordDark?: string
  /** Coordinates drawn outside the board. */
  readonly coordOutside?: string
  /** Arrow and square-highlight colors by brush letter, as in PGN `[%cal]`/`[%csl]` (G, R, B, Y). */
  readonly brushes?: Readonly<Record<string, string>>
  /** Opacity of highlighted squares (chess.com: 0.8). */
  readonly shapeOpacity?: number
  /** Opacity of arrows (chess.com: 0.64, its 0.8 colour drawn at 0.8). */
  readonly arrowOpacity?: number
  readonly arrow?: Partial<ArrowStyle>
}

/** A board look, as plain data (JSON-serializable). */
export interface BoardTheme {
  readonly id: string
  readonly name: string
  readonly author?: string
  readonly license?: string
  readonly surface:
    | { readonly kind: 'colors'; readonly light: string; readonly dark: string }
    /** A whole-board picture (svg, png, jpg, webp), drawn only on the geometry it was made for. */
    | { readonly kind: 'image'; readonly src: string; readonly geometry: Geometry }
    /** One texture per square color: works on any geometry. */
    | { readonly kind: 'tiles'; readonly light: string; readonly dark: string }
  readonly overlays?: Overlays
}

/** A piece set, as plain data. */
export interface PieceSet {
  readonly id: string
  readonly name: string
  readonly author?: string
  readonly license?: string
  readonly attribution?: string
  /** URL template with `{color}` (white|black), `{c}` (w|b), `{role}` (k) and `{Role}` (K). */
  readonly url: string
  /** Roles this set draws. Others come from `fallback`. */
  readonly roles?: readonly string[]
  readonly fallback?: PieceSet
}

export const DEFAULT_THEME: BoardTheme = {
  id: 'sand',
  name: 'Sand',
  surface: { kind: 'colors', light: '#f2e6cf', dark: '#c49a6c' },
}

// The marks of chess.com-style boards: yellow last move and selection, soft dots, red premoves, orange arrows.
const DEFAULT_OVERLAYS = {
  lastMove: 'rgb(255 255 51 / 0.5)',
  selected: 'rgb(255 255 51 / 0.5)',
  dest: 'rgb(0 0 0 / 0.14)',
  check: 'rgb(255 0 0 / 0.75)',
  premove: 'rgb(244 63 94 / 0.5)',
  cursor: 'rgb(0 120 255 / 0.9)',
  hover: 'rgb(255 255 255 / 0.7)',
  coordLight: 'rgb(0 0 0 / 0.55)',
  coordDark: 'rgb(255 255 255 / 0.8)',
  coordOutside: 'currentColor',
} satisfies Omit<Overlays, 'brushes' | 'arrow' | 'shapeOpacity' | 'arrowOpacity'>

const DEFAULT_BRUSHES: Record<string, string> = { Y: 'rgb(255 170 0)', G: 'rgb(150 190 70)', R: 'rgb(235 97 80)', B: 'rgb(82 176 220)' }

export function pieceUrl(set: PieceSet, piece: Piece): string {
  if (set.roles && !set.roles.includes(piece.role) && set.fallback) return pieceUrl(set.fallback, piece)
  return set.url
    .replaceAll('{color}', piece.color)
    .replaceAll('{c}', piece.color[0]!)
    .replaceAll('{role}', piece.role.toLowerCase())
    .replaceAll('{Role}', piece.role.toUpperCase())
}

export const brushes = (theme: BoardTheme): Record<string, string> => ({ ...DEFAULT_BRUSHES, ...theme.overlays?.brushes })
export const arrowStyle = (theme: BoardTheme): ArrowStyle => ({ ...DEFAULT_ARROW, ...theme.overlays?.arrow })
export const shapeOpacity = (theme: BoardTheme): number => theme.overlays?.shapeOpacity ?? 0.8
export const arrowOpacity = (theme: BoardTheme): number => theme.overlays?.arrowOpacity ?? 0.64

const css = (url: string) => `url("${url.replace(/["\\]/g, '\\$&')}")`

/** The squares as one CSS background: a single SVG over the whole board with crisp edges. A repeating conic gradient
 *  leaves notches at the square corners in Chrome whenever a square is a fractional number of pixels. */
export function checkerboard(light: string, dark: string, files = 8, ranks = 8): string {
  return `url("data:image/svg+xml,${encodeURIComponent(checkerboardSvg(light, dark, files, ranks))}") 0 0 / 100% 100% no-repeat`
}

function checkerboardSvg(light: string, dark: string, files: number, ranks: number, style = ''): string {
  let d = ''
  for (let y = 0; y < ranks; y++) for (let x = (y + 1) % 2; x < files; x += 2) d += `M${x} ${y}h1v1h-1z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${files} ${ranks}" preserveAspectRatio="none" shape-rendering="crispEdges"${style}><rect width="${files}" height="${ranks}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`
}

/** Paints the surface and sets the overlay colors as CSS variables on the board element. */
export function applyTheme(el: HTMLElement, tiles: HTMLElement, theme: BoardTheme, g: Geometry): void {
  let s = theme.surface
  // Coordinates read best in the other square's color, as on chess.com
  const coords = s.kind === 'colors' ? { coordLight: s.dark, coordDark: s.light } : {}
  const o = { ...DEFAULT_OVERLAYS, ...coords, ...theme.overlays }
  for (const [k, v] of Object.entries(o)) if (typeof v === 'string') el.style.setProperty(`--cfw-${k}`, v)
  // A picture made for another board size would misplace the squares: use plain colors instead.
  if (s.kind === 'image' && (s.geometry.files !== g.files || s.geometry.ranks !== g.ranks)) s = DEFAULT_THEME.surface as typeof s
  el.style.background = ''
  tiles.replaceChildren()
  if (s.kind === 'colors') {
    // In the page and not as a background: Chrome rounds a fractional square edge (757 / 8) the same way here as in
    // the highlight and shape layers, which are inline SVG too, so they meet the squares without a seam
    tiles.innerHTML = checkerboardSvg(s.light, s.dark, g.files, g.ranks, ' style="position:absolute;inset:0;width:100%;height:100%"')
  } else if (s.kind === 'image') {
    el.style.background = `${css(s.src)} 0 0 / 100% 100% no-repeat`
  } else {
    for (let y = 0; y < g.ranks; y++)
      for (let x = 0; x < g.files; x++) {
        const t = document.createElement('div')
        t.style.cssText = `position:absolute;left:${(x * 100) / g.files}%;top:${(y * 100) / g.ranks}%;width:${100 / g.files}%;height:${100 / g.ranks}%;background:${css((x + y) % 2 ? s.dark : s.light)} center/cover`
        tiles.append(t)
      }
  }
}
