import { createGame, type Game } from '@chess-fw/core'
import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Board, Clock, useGame, useStore } from '../src'

const pieceSet = { id: 't', name: 'test', url: '/{c}{Role}.svg' }
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const pieceNodes = () => host.querySelectorAll('[style*="will-change"]')

describe('react bindings', () => {
  it('renders once per move and never for clock time', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
    let game!: Game
    let renders = 0
    function App() {
      game = useGame(() => createGame({ clock: { initial: 60_000, increment: 0 } }))
      const ply = useStore(game, s => s.viewed.ply)
      renders++
      return (
        <>
          <span id="ply">{ply}</span>
          <Clock store={game} color="white" />
          <Board store={game} pieceSet={pieceSet} />
        </>
      )
    }
    act(() => root.render(<StrictMode><App /></StrictMode>))
    act(() => void game.move('e4'))
    act(() => void game.move('e5'))
    const before = renders
    act(() => vi.advanceTimersByTime(5_000))
    expect(renders).toBe(before)
    expect(host.querySelector('[role=timer]')!.textContent).toBe('0:55')
    expect(host.querySelector('[role=timer]')!.hasAttribute('data-running')).toBe(true)
    expect(host.querySelector('#ply')!.textContent).toBe('2')
    expect(host.querySelectorAll('[role=application]')).toHaveLength(1)
  })

  it('gives StrictMode a live store after its extra unmount', () => {
    let game!: Game
    function App() {
      game = useGame(() => createGame())
      return <span id="turn">{useStore(game, s => s.viewed.turn)}</span>
    }
    act(() => root.render(<StrictMode><App /></StrictMode>))
    act(() => void game.move('e4'))
    expect(host.querySelector('#turn')!.textContent).toBe('black')
  })

  it('does not let missing props overwrite what the game set', () => {
    let game!: Game
    function App() {
      game = useGame(() => createGame())
      return <Board store={game} pieceSet={pieceSet} orientation="black" />
    }
    act(() => root.render(<App />))
    act(() => void game.move('e4'))
    act(() => void game.move('d5'))
    act(() => void game.move('exd5'))
    act(() => root.render(<App />))
    expect(pieceNodes()).toHaveLength(31)
  })
})
