import { describe, expect, it } from 'vitest'
import { createAnalysis, createEditor, createPuzzle, parsePgn, PgnError, writePgn, START_FEN } from '../src'

describe('pgn', () => {
  const PGN = `[Event "Test"]
[White "Ana"]
[Black "Luis"]
[Result "*"]

1. e4 { Best by test [%clk 0:03:00] [%eval 0.25] } 1... e5 $1 (1... c5 { Sicilian } 2. Nf3 (2. c3) 2... d6) 2. Nf3!? { [%cal Gf3e5,Rd8h4] [%csl Ye5] } *
`

  it('round-trips variations, comments, NAGs and annotations', () => {
    const game = parsePgn(PGN)
    const again = parsePgn(writePgn(game.tree, game.headers))
    expect(again).toEqual(game)
    const e4 = game.tree.children[0]!
    expect(e4).toMatchObject({ san: 'e4', comments: ['Best by test'], clock: 180_000, eval: { cp: 25 } })
    expect(e4.children.map(c => c.san)).toEqual(['e5', 'c5'])
    expect(e4.children[0]!.children[0]).toMatchObject({ nags: [5], shapes: [{ brush: 'G', orig: 'f3', dest: 'e5' }, { brush: 'R', orig: 'd8', dest: 'h4' }, { brush: 'Y', orig: 'e5' }] })
  })

  it('handles a FEN header with black to move (v3 bug #6)', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 3 2'
    const game = parsePgn(`[FEN "${fen}"]\n[SetUp "1"]\n\n2... Nf6 3. Nxe5 *`)
    expect(game.tree.fen).toBe(fen)
    const text = writePgn(game.tree, game.headers)
    expect(text).toContain('2... Nf6 3. Nxe5 *')
    expect(text).toContain(`[FEN "${fen}"]`)
  })

  it('throws on illegal moves', () => {
    expect(() => parsePgn('1. e4 e4 *')).toThrow(PgnError)
  })
})

describe('analysis', () => {
  it('creates, promotes and removes variations', () => {
    const a = createAnalysis()
    a.move('e4')
    a.move('e5')
    a.navigate('prev')
    const c5 = a.move('c5')
    expect(c5.ok && a.getSnapshot().mainline).toBe(false)
    if (!c5.ok) throw new Error()
    a.promote(c5.path)
    expect(a.getSnapshot().mainline).toBe(true)
    a.setComment(c5.path, 'Sicilian')
    expect(a.pgn()).toContain('1. e4 c5 { Sicilian } (1... e5) *')
    a.remove(c5.path)
    expect(a.getSnapshot().viewed.san).toBe('e4')
  })
})

describe('puzzle', () => {
  it('waits for advance() before each opponent move and solves step by step', () => {
    const p = createPuzzle({ fen: START_FEN, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'] })
    expect(p.getSnapshot()).toMatchObject({ color: 'black', pending: true, path: '', progress: { done: 0, total: 2 } })
    expect(p.hint()).toBeNull()
    expect(p.move('e5').ok).toBe(false) // the opponent has not moved yet
    expect(p.advance()).toBe(true)
    expect(p.advance()).toBe(false)
    expect(p.hint()).toEqual({ from: 'e7', to: 'e5' })
    expect(p.move('d7d5')).toEqual({ ok: false, reason: 'wrong' })
    expect(p.getSnapshot()).toMatchObject({ failed: true, status: 'playing', mistake: { san: 'd5' } })
    expect(p.getSnapshot().viewed.san).toBe('d5') // the wrong move stays on the board, outside the line…
    expect(p.move('e5').ok).toBe(false) // …and blocks moves until retry()
    p.retry()
    expect(p.getSnapshot()).toMatchObject({ mistake: null, viewed: { san: 'e4' } })
    p.move('e5')
    expect(p.getSnapshot()).toMatchObject({ pending: true, viewed: { san: 'e5' } })
    p.advance()
    expect(p.getSnapshot().viewed.san).toBe('Nf3')
    p.move('Nc6')
    expect(p.getSnapshot()).toMatchObject({ status: 'solved', pending: false, progress: { done: 2, total: 2 } })
  })

  it('looks back without losing the live line, and the reply does not pull the view', () => {
    const p = createPuzzle({ fen: START_FEN, moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'] })
    p.advance()
    p.move('e5')
    const live = p.getSnapshot().livePath
    p.navigate('')
    expect(p.getSnapshot()).toMatchObject({ path: '', viewed: { fen: START_FEN } })
    p.advance() // Nf3 arrives while the solver looks at the start
    expect(p.getSnapshot().path).toBe('')
    expect(p.getSnapshot().livePath.startsWith(live)).toBe(true)
    p.navigate('nowhere')
    expect(p.getSnapshot().path).toBe('')
    p.navigate('next')
    expect(p.getSnapshot().viewed.san).toBe('e4')
    p.navigate('last')
    expect(p.getSnapshot().viewed.san).toBe('Nf3')
  })

  it('accepts any mate (v3 bug #10)', () => {
    const p = createPuzzle({ fen: '6k1/5ppp/8/8/8/8/5PPP/RR4K1 b - - 0 1', moves: ['g8h8', 'a1a8'] })
    p.advance()
    expect(p.move('b1b8').ok).toBe(true)
    expect(p.getSnapshot().status).toBe('solved')
  })
})

describe('editor', () => {
  it('builds a FEN and drops castling that no longer applies', () => {
    const e = createEditor()
    e.put('h1', null)
    expect(e.getSnapshot().fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w Qkq - 0 1')
    e.setTurn('black')
    expect(e.getSnapshot().fen.split(' ')[1]).toBe('b')
  })

  it('reports invalid positions and loads FENs', () => {
    const e = createEditor()
    e.clear()
    expect(e.getSnapshot().valid.ok).toBe(false)
    expect(e.load('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toBe(true)
    expect(e.getSnapshot().valid.ok).toBe(true)
    expect(e.load('not a fen')).toBe(false)
  })
})
