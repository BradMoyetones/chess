import { describe, expect, it } from 'vitest'
import { createEditor } from '../src'

describe('editor en passant', () => {
  // Black just played d7-d5 next to the white pawn on e5
  const fen = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1'

  it('lists the squares the side to move could take on and writes the chosen one', () => {
    const e = createEditor({ fen })
    expect(e.getSnapshot().enPassantSquares).toEqual(['d6'])
    expect(e.getSnapshot().enPassant).toBeNull()
    e.setEnPassant('d6')
    expect(e.getSnapshot().fen).toBe('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 1')
    expect(e.getSnapshot().valid.ok).toBe(true)
  })

  it('reads it from a FEN and drops it when the position no longer allows it', () => {
    const e = createEditor({ fen: fen.replace(' - 0 1', ' d6 0 1') })
    expect(e.getSnapshot().enPassant).toBe('d6')
    e.put('e5', null)
    expect(e.getSnapshot().enPassant).toBeNull()
    expect(e.getSnapshot().fen).toContain(' KQkq - ')
    e.put('e5', { color: 'white', role: 'p' })
    expect(e.getSnapshot().enPassant).toBe('d6')
    e.setTurn('black')
    expect(e.getSnapshot().enPassantSquares).toEqual([])
  })

  it('works for black too', () => {
    const e = createEditor({ fen: 'rnbqkbnr/pppp1ppp/8/8/3Pp3/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1' })
    expect(e.getSnapshot().enPassantSquares).toEqual(['d3'])
  })
})
