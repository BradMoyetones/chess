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

describe('promotion picker', () => {
  function promote(close: (picker: HTMLElement, el: HTMLElement) => void) {
    const onMove = vi.fn()
    const board = createBoard(document.createElement('div'), {
      pieceSet,
      pieces: new Map<Square, Piece>([['a7', { color: 'white', role: 'p' }]]),
      dests: new Map<Square, Square[]>([['a7', ['a8']]]),
      onMove,
    })
    const el = board.element
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON() {} })
    el.setPointerCapture = () => {}
    const send = (type: string, sq: string) => el.dispatchEvent(new PointerEvent(type, { button: 0, pointerId: 1, bubbles: true, ...at(sq) }))
    send('pointerdown', 'a7')
    send('pointermove', 'a8')
    send('pointerup', 'a8')
    const picker = el.querySelector<HTMLElement>('button[aria-label]')!.parentElement!
    const shaded = picker.style.background
    close(picker, el)
    const after = picker.style.background
    board.destroy()
    return { shaded, after, moves: onMove.mock.calls.map(c => c[0]) }
  }

  it('clears the shade after choosing a piece', () => {
    const r = promote(picker => picker.querySelector<HTMLButtonElement>('button')!.click())
    expect(r.shaded).not.toBe('')
    expect(r.after).toBe('')
    expect(r.moves).toEqual([{ from: 'a7', to: 'a8', promotion: 'q' }])
  })

  it('clears the shade when cancelled by pressing elsewhere', () => {
    const r = promote((_, el) => el.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, bubbles: true, ...at('e4') })))
    expect(r.after).toBe('')
    expect(r.moves).toEqual([])
  })
})

describe('editing a position', () => {
  function setup(options: Partial<BoardOptions> = {}) {
    const onDropOff = vi.fn(), onDrop = vi.fn(), onSquareTap = vi.fn(), onRightClick = vi.fn()
    const dests = new Map<Square, Square[]>([['b1', ['c3']]])
    const board = createBoard(document.createElement('div'), { pieceSet, pieces, dests, onDropOff, onDrop, onSquareTap, onRightClick, ...options })
    const el = board.element
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800, right: 800, bottom: 800, x: 0, y: 0, toJSON() {} })
    el.setPointerCapture = () => {}
    const send = (type: string, where: { clientX: number; clientY: number }, button = 0, target: EventTarget = el) =>
      target.dispatchEvent(new PointerEvent(type, { button, pointerId: 1, bubbles: true, ...where }))
    const shown = () => el.querySelectorAll('[style*="will-change"]').length
    return { board, el, send, shown, onDropOff, onDrop, onSquareTap, onRightClick }
  }
  const outside = { clientX: 900, clientY: 300 }

  it('takes a piece dropped off the board away at once', () => {
    const t = setup()
    t.send('pointerdown', at('b1'))
    t.send('pointermove', outside)
    t.send('pointerup', outside)
    expect(t.onDropOff).toHaveBeenCalledWith('b1')
    expect(t.shown()).toBe(1)
    t.board.destroy()
  })

  it('sends a piece dropped off the board back without onDropOff', () => {
    const t = setup({ onDropOff: undefined })
    t.send('pointerdown', at('b1'))
    t.send('pointermove', outside)
    t.send('pointerup', outside)
    expect(t.shown()).toBe(2)
    t.board.destroy()
  })

  it('drops a spare piece dragged in with dragNew', () => {
    const t = setup()
    const queen = { color: 'white', role: 'q' } as const
    t.board.dragNew(queen, new PointerEvent('pointerdown', outside))
    expect(t.shown()).toBe(3)
    t.send('pointermove', at('b8'), 0, window)
    t.send('pointerup', at('b8'), 0, window)
    expect(t.onDrop).toHaveBeenCalledWith({ piece: queen, to: 'b8' })
    expect(t.shown()).toBe(2)
    t.board.dragNew(queen, new PointerEvent('pointerdown', outside))
    t.send('pointerup', outside, 0, window)
    expect(t.onDrop).toHaveBeenCalledTimes(1)
    t.board.destroy()
  })

  it('taps only when the press does not become a drag', () => {
    const t = setup()
    t.send('pointerdown', at('e4'))
    t.send('pointerup', at('e4'))
    t.send('pointerdown', at('b1'))
    t.send('pointermove', at('c3'))
    t.send('pointerup', at('c3'))
    expect(t.onSquareTap.mock.calls).toEqual([['e4']])
    t.board.destroy()
  })

  it('calls onRightClick instead of drawing', () => {
    const t = setup()
    t.send('pointerdown', at('b8'), 2)
    t.send('pointerup', at('b8'), 2)
    expect(t.onRightClick).toHaveBeenCalledWith('b8')
    t.board.destroy()
  })
})
