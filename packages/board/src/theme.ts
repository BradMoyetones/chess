import type { Geometry, Piece } from '@chess-fw/core'

/** Colors for everything drawn over the squares. Any CSS color. */
export interface Overlays {
  readonly lastMove?: string
  readonly selected?: string
  readonly dest?: string
  readonly check?: string
  readonly premove?: string
  readonly cursor?: string
  readonly coordLight?: string
  readonly coordDark?: string
  /** Arrow and circle colors by brush letter, as in PGN `[%cal]` (G, R, B, Y). */
  readonly brushes?: Readonly<Record<string, string>>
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

const DEFAULT_OVERLAYS: Required<Omit<Overlays, 'brushes'>> & { brushes: Record<string, string> } = {
  lastMove: 'rgb(155 199 0 / 0.41)',
  selected: 'rgb(20 85 30 / 0.5)',
  dest: 'rgb(20 85 30 / 0.5)',
  check: 'rgb(255 0 0 / 0.75)',
  premove: 'rgb(20 30 85 / 0.5)',
  cursor: 'rgb(0 120 255 / 0.9)',
  coordLight: 'rgb(0 0 0 / 0.55)',
  coordDark: 'rgb(255 255 255 / 0.8)',
  brushes: { G: '#15781b', R: '#882020', B: '#003088', Y: '#e68f00' },
}

export function pieceUrl(set: PieceSet, piece: Piece): string {
  if (set.roles && !set.roles.includes(piece.role) && set.fallback) return pieceUrl(set.fallback, piece)
  return set.url
    .replaceAll('{color}', piece.color)
    .replaceAll('{c}', piece.color[0]!)
    .replaceAll('{role}', piece.role.toLowerCase())
    .replaceAll('{Role}', piece.role.toUpperCase())
}

export const brushes = (theme: BoardTheme): Record<string, string> => ({ ...DEFAULT_OVERLAYS.brushes, ...theme.overlays?.brushes })

const css = (url: string) => `url("${url.replace(/["\\]/g, '\\$&')}")`

/** Paints the surface and sets the overlay colors as CSS variables on the board element. */
export function applyTheme(el: HTMLElement, tiles: HTMLElement, theme: BoardTheme, g: Geometry): void {
  const o = { ...DEFAULT_OVERLAYS, ...theme.overlays }
  for (const [k, v] of Object.entries(o)) if (typeof v === 'string') el.style.setProperty(`--cfw-${k}`, v)
  let s = theme.surface
  // A picture made for another board size would misplace the squares: use plain colors instead.
  if (s.kind === 'image' && (s.geometry.files !== g.files || s.geometry.ranks !== g.ranks)) s = DEFAULT_THEME.surface as typeof s
  el.style.background = ''
  tiles.replaceChildren()
  if (s.kind === 'colors') {
    // shortcut: the 2×2 pattern assumes an even geometry; odd boards need per-square tiles.
    el.style.background = `repeating-conic-gradient(${s.dark} 0 25%, ${s.light} 0 50%) 0 0 / calc(200% / ${g.files}) calc(200% / ${g.ranks})`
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
