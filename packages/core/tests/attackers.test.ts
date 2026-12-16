import { describe, expect, it } from 'vitest'
import { attackers } from '../src'

describe('attackers', () => {
  it('lists the pieces of a color that hit a square, whoever is to move', () => {
    // 1. e4 d5: the e4 pawn hits d5, the d8 queen defends it
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2'
    expect(attackers(fen, 'd5', 'white')).toEqual(['e4'])
    expect(attackers(fen, 'd5', 'black')).toEqual(['d8'])
    expect(attackers(fen, 'h5', 'white').sort()).toEqual(['d1'])
  })
})
