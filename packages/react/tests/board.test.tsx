// El tablero de @chess-fw/board con eventos de puntero reales (happy-dom vive en este paquete, no en board)
import { createBoard, type BoardOptions } from '@chess-fw/board'
import type { Piece, Square } from '@chess-fw/core'
import { describe, expect, it, vi } from 'vitest'

const pieceSet = { id: 't', name: 'test', url: '/{c}{Role}.svg' }
const pieces = new Map<Square, Piece>([['b1', { color: 'white', role: 'n' }], ['b8', { color: 'black', role: 'n' }]])
// 800 px de lado: cada casilla mide 100, con las blancas abajo
const at = (sq: string) => ({ clientX: ('abcdefgh'.indexOf(sq[0]!) + 0.5) * 100, clientY: (8 - Number(sq[1]) + 0.5) * 100 })

function drag(options: Partial<BoardOptions>, from: string, to: string) {
  const onIllegal = vi.fn()
  const onMove = vi.fn()
  const board = createBoard(document.createElement('div'), { pieceSet, pieces, onIllegal, onMove, ...options })
  const el = board.element
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON() {} })
  el.setPointerCapture = () => {}
  const send = (type: string, sq: string) => el.dispatchEvent(new PointerEvent(type, { button: 0, pointerId: 1, bubbles: true, ...at(sq) }))
  send('pointerdown', from)
  send('pointermove', to)
  const followed = [...el.querySelectorAll<HTMLElement>('[style*="will-change"]')].some(n => n.style.zIndex === '10')
  send('pointerup', to)
  board.destroy()
  return { followed, illegal: onIllegal.mock.calls.length, moved: onMove.mock.calls.length }
}

describe('grabbing pieces that cannot move now', () => {
  it('lets the player pick up their piece off turn and sends it back with onIllegal', () => {
    expect(drag({ grabColor: 'white', dests: null }, 'b1', 'c3')).toEqual({ followed: true, illegal: 1, moved: 0 })
  })

  it('leaves the rival pieces and boards without grabColor as they were', () => {
    expect(drag({ grabColor: 'white', dests: null }, 'b8', 'c6')).toEqual({ followed: false, illegal: 0, moved: 0 })
    expect(drag({ dests: null }, 'b1', 'c3')).toEqual({ followed: false, illegal: 0, moved: 0 })
  })

  it('still plays legal drops and reports illegal ones on your turn', () => {
    const dests = new Map<Square, Square[]>([['b1', ['c3', 'a3']]])
    expect(drag({ dests }, 'b1', 'c3')).toEqual({ followed: true, illegal: 0, moved: 1 })
    expect(drag({ dests }, 'b1', 'b3')).toEqual({ followed: true, illegal: 1, moved: 0 })
  })
})
