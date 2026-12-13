import { describe, expect, it } from 'vitest'
import type { Piece } from '@chess-fw/core'
import { arrowShape, DEFAULT_ARROW, reconcile, screenOf, squareAtScreen, STANDARD, type Placed } from '../src/geometry'
import { pieceUrl } from '../src/theme'

const N: Piece = { color: 'white', role: 'n' }
const P: Piece = { color: 'white', role: 'p' }

describe('screen geometry', () => {
  it('maps squares both ways for each orientation', () => {
    expect(screenOf('a8', 'white', STANDARD)).toEqual([0, 0])
    expect(screenOf('a8', 'black', STANDARD)).toEqual([7, 7])
    expect(squareAtScreen(0, 0, 'black', STANDARD)).toBe('h1')
    expect(squareAtScreen(8, 0, 'white', STANDARD)).toBeNull()
  })

  it('works on boards that are not 8×8', () => {
    const g = { files: 10, ranks: 10 }
    expect(screenOf('j10', 'white', g)).toEqual([9, 0])
    expect(squareAtScreen(9, 9, 'white', g)).toBe('j1')
  })
})

describe('reconcile', () => {
  let id = 100
  const newId = () => id++

  it('keeps the element of a piece that moved', () => {
    const prev: Placed[] = [{ id: 1, piece: N, square: 'g1' }, { id: 2, piece: P, square: 'e2' }]
    const { placed, removed } = reconcile(prev, new Map([['f3', N], ['e2', P]]), newId)
    expect(placed).toContainEqual({ id: 1, piece: N, square: 'f3' })
    expect(placed).toContainEqual({ id: 2, piece: P, square: 'e2' })
    expect(removed).toEqual([])
  })

  it('moves the nearest of two identical pieces and removes captures', () => {
    const prev: Placed[] = [{ id: 1, piece: N, square: 'b1' }, { id: 2, piece: N, square: 'g1' }, { id: 3, piece: P, square: 'd5' }]
    const { placed, removed } = reconcile(prev, new Map([['b1', N], ['f3', N]]), newId)
    expect(placed).toContainEqual({ id: 2, piece: N, square: 'f3' })
    expect(removed.map(p => p.id)).toEqual([3])
  })

  it('creates new elements for promoted pieces', () => {
    const { placed } = reconcile([{ id: 1, piece: P, square: 'a7' }], new Map([['a8', { color: 'white', role: 'q' }]]), () => 7)
    expect(placed).toEqual([{ id: 7, piece: { color: 'white', role: 'q' }, square: 'a8' }])
  })
})

describe('arrows', () => {
  const points = (d: string) => d.slice(1, -1).split('L').map(p => p.split(' ').map(Number))

  it('draws a straight arrow as one shape whose tip is the target center', () => {
    const pts = points(arrowShape([0, 0], [0, 3]))
    expect(pts).toHaveLength(7)
    expect(pts[3]).toEqual([0.5, 3.5])
    // The tail starts away from the origin center, along the arrow
    expect(pts[0]![1]).toBeCloseTo(0.5 + DEFAULT_ARROW.start)
  })

  it('bends knight jumps into an L, long leg first', () => {
    const pts = points(arrowShape([6, 7], [5, 5]))
    expect(pts).toHaveLength(9)
    expect(pts[4]).toEqual([5.5, 5.5])
    // Two ranks up first: the outline bends around (6.5, 5.5)
    expect(Math.abs(pts[1]![0]! - 6.5)).toBeCloseTo(DEFAULT_ARROW.width / 2)
    expect(Math.abs(pts[1]![1]! - 5.5)).toBeCloseTo(DEFAULT_ARROW.width / 2)
  })
})

describe('piece urls', () => {
  it('fills the template and falls back for unknown roles', () => {
    const fallback = { id: 'f', name: 'F', url: '/f/{c}{Role}.svg' }
    const set = { id: 's', name: 'S', url: '/s/{color}-{role}.svg', roles: ['k', 'q'], fallback }
    expect(pieceUrl(set, { color: 'black', role: 'q' })).toBe('/s/black-q.svg')
    expect(pieceUrl(set, { color: 'white', role: 'n' })).toBe('/f/wN.svg')
  })
})
