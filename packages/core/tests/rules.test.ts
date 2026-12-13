import { describe, expect, it } from 'vitest'
import { analyse, applyMove, premoveDests, sanLine, START_FEN } from '../src/rules'

// Counts leaf positions through the public rules API, so a future rules engine is checked the same way.
function perft(fen: string, depth: number): number {
  if (depth === 0) return 1
  let n = 0
  for (const [from, tos] of analyse(fen).dests)
    for (const to of tos) {
      const m = applyMove(fen, { from, to })
      if (m === 'promotion-required')
        for (const promotion of ['q', 'r', 'b', 'n']) n += perft((applyMove(fen, { from, to, promotion }) as { fen: string }).fen, depth - 1)
      else if (typeof m !== 'string') n += perft(m.fen, depth - 1)
    }
  return n
}

describe('perft (chessprogramming.org)', () => {
  it.each([
    ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 3, 8902],
    ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 2, 2039],
    ['position 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 3, 2812],
    ['position 4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 2, 264],
    ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 2, 1486],
  ])('%s', (_, fen, depth, nodes) => expect(perft(fen, depth)).toBe(nodes), 60_000)
})

describe('applyMove', () => {
  it('asks for a promotion only when one is legal', () => {
    const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1'
    expect(applyMove(fen, { from: 'a7', to: 'a8' })).toBe('promotion-required')
    expect(applyMove(fen, { from: 'a7', to: 'b8' })).toBe('illegal')
    expect(applyMove(fen, 'a7a8n')).toMatchObject({ san: 'a8=N', promotion: 'n' })
  })

  it('accepts SAN and UCI and flags the move', () => {
    const castle = applyMove('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O')
    expect(castle).toMatchObject({ castle: true, uci: 'e1g1', color: 'white' })
    expect(applyMove('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8')).toMatchObject({ check: true, san: 'Ra8+' })
  })
})

describe('analyse', () => {
  it('finds the checked king and decides mate', () => {
    const a = analyse('R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1')
    expect(a.check).toBe('g8')
    expect(a.end).toMatchObject({ termination: 'checkmate', result: '1-0', winner: 'white' })
  })
})

describe('premoveDests', () => {
  it('ignores blockers and offers castling', () => {
    const { pieces } = analyse('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    const dests = premoveDests(pieces, 'black')
    expect(dests.get('e8')).toEqual(expect.arrayContaining(['g8', 'c8']))
    expect(dests.get('a8')).toContain('a1')
  })
})

describe('sanLine', () => {
  it('turns a UCI line into SAN and stops at an illegal move', () => {
    expect(sanLine(START_FEN, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'])).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'])
    expect(sanLine(START_FEN, ['e2e4', 'e2e4', 'g1f3'])).toEqual(['e4'])
  })
})
