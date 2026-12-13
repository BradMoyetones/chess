import { createGame, lineTo, type Color, type Game, type TreeNode } from '@chess-fw/core'
import { Board, Clock, useGame, useStore } from '@chess-fw/react'
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BOARD_THEMES, PIECE_SETS } from './themes'
import './style.css'

const YOU: Color = 'white'
const BOT: Color = 'black'

/** Plays a random legal move for `color` after a short pause: enough to try premoves. */
function useRandomBot(game: Game, color: Color): void {
  useEffect(() => {
    let timer = 0
    const off = game.subscribe(s => {
      clearTimeout(timer)
      if (s.status.kind !== 'playing' || s.live.turn !== color) return
      timer = window.setTimeout(() => {
        const moves = [...s.live.dests].flatMap(([from, tos]) => tos.map(to => ({ from, to })))
        const move = moves[Math.floor(Math.random() * moves.length)]
        if (move && !game.move(move).ok) game.move({ ...move, promotion: 'q' })
      }, 400 + Math.random() * 800)
    })
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [game, color])
}

function Moves({ game }: { game: Game }) {
  const tree = useStore(game, s => s.tree)
  const livePath = useStore(game, s => s.livePath)
  const path = useStore(game, s => s.path)
  const line = lineTo(tree, livePath).slice(1)
  const cell = (node: TreeNode | undefined, i: number) => {
    if (!node) return <span key={i} />
    const at = livePath.slice(0, (i + 1) * 2)
    return (
      <button key={i} onClick={() => game.navigate(at)} aria-current={at === path || undefined}>
        {node.san}
      </button>
    )
  }
  const rows = []
  for (let i = 0; i < line.length; i += 2) rows.push(<span key={`n${i}`}>{i / 2 + 1}.</span>, cell(line[i], i), cell(line[i + 1], i + 1))
  return <div className="moves">{rows}</div>
}

function Status({ game }: { game: Game }) {
  const status = useStore(game, s => s.status)
  return <div className="status">{status.kind === 'ended' ? `${status.result} · ${status.termination}` : 'En juego'}</div>
}

function RenderCount() {
  const renders = useRef(0)
  renders.current++
  return <span className="small">renders de la app: {renders.current}</span>
}

function Play() {
  const game = useGame(() => createGame({ clock: { initial: 180_000, increment: 2_000 }, premove: YOU }))
  useRandomBot(game, BOT)
  const [orientation, setOrientation] = useState<Color>(YOU)
  const [pieceSet, setPieceSet] = useState(PIECE_SETS[0]!)
  const [theme, setTheme] = useState(BOARD_THEMES[2]!)
  const top = orientation === 'white' ? 'black' : 'white'
  return (
    <main>
      <Board store={game} color={YOU} pieceSet={pieceSet} theme={theme} orientation={orientation} />
      <aside>
        <Clock store={game} color={top} className="clock" />
        <Status game={game} />
        <Moves game={game} />
        <div className="row">
          <button onClick={() => game.navigate('first')} aria-label="Inicio">⏮</button>
          <button onClick={() => game.navigate('prev')} aria-label="Anterior">◀</button>
          <button onClick={() => game.navigate('next')} aria-label="Siguiente">▶</button>
          <button onClick={() => game.navigate('last')} aria-label="Final">⏭</button>
        </div>
        <div className="row">
          <button onClick={() => setOrientation(top)}>Girar</button>
          <button onClick={() => game.takeback(2)}>Deshacer</button>
          <button onClick={() => game.resign(YOU)}>Rendirse</button>
        </div>
        <select value={pieceSet.id} onChange={e => setPieceSet(PIECE_SETS.find(p => p.id === e.target.value)!)}>
          {PIECE_SETS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={theme.id} onChange={e => setTheme(BOARD_THEMES.find(t => t.id === e.target.value)!)}>
          {BOARD_THEMES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <Clock store={game} color={orientation} className="clock" />
        <RenderCount />
      </aside>
    </main>
  )
}

function App() {
  const [round, setRound] = useState(0)
  return (
    <>
      <nav>
        <strong>chess-fw playground</strong>
        <a href="/">React · jugar vs bot</a>
        <a href="/vanilla.html">Vanilla · análisis</a>
        <button onClick={() => setRound(r => r + 1)}>Nueva partida</button>
      </nav>
      <Play key={round} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
