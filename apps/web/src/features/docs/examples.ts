// Los ejemplos de /docs. El de Node se corrió tal cual contra el core compilado; vanilla y React son los mismos
// patrones que usan el playground y este sitio.
export const INSTALL = `pnpm add @chess-fw/core @chess-fw/board        # vanilla
pnpm add @chess-fw/core @chess-fw/react        # React (incluye el tablero)
pnpm add @chess-fw/engine                      # Stockfish u otro motor UCI`;

export const EXAMPLES = {
  vanilla: {
    label: "Vanilla",
    code: `import { createGame } from '@chess-fw/core'
import { bind, createBoard } from '@chess-fw/board'

const game = createGame({ clock: { initial: 180_000, increment: 2_000 } })
const board = createBoard(document.getElementById('board')!, {
  pieceSet: { id: 'mine', name: 'Mine', url: '/pieces/{c}{Role}.svg' },
  coordinates: 'inside',
})
bind(board, game) // el tablero sigue a la partida y le manda las jugadas

game.on('move', ({ move, sound }) => console.log(move.san, sound))
game.subscribe((s) => (document.title = s.status.kind === 'ended' ? s.status.result : 'Jugando'))`,
  },
  react: {
    label: "React",
    code: `import { createGame } from '@chess-fw/core'
import { Board, Clock, useGame, useStore } from '@chess-fw/react'

const pieces = { id: 'mine', name: 'Mine', url: '/pieces/{c}{Role}.svg' }

export function Play() {
  const game = useGame(() => createGame({ clock: { initial: 300_000, increment: 0 }, premove: 'white' }))
  const status = useStore(game, (s) => s.status) // solo se vuelve a pintar si cambia
  return (
    <>
      <Clock store={game} color="black" />
      <Board store={game} color="white" pieceSet={pieces} />
      <Clock store={game} color="white" />
      {status.kind === 'ended' && <p>{status.result}</p>}
    </>
  )
}`,
  },
  svelte: {
    label: "Svelte",
    code: `<script lang="ts">
  import { onMount } from 'svelte'
  import { createGame } from '@chess-fw/core'
  import { bind, createBoard } from '@chess-fw/board'

  // El store de @chess-fw cumple el contrato de Svelte (subscribe llama al momento y devuelve cómo dejarlo)
  const game = createGame()
  let el: HTMLDivElement

  onMount(() => {
    const board = createBoard(el, { pieceSet: { id: 'mine', name: 'Mine', url: '/pieces/{c}{Role}.svg' } })
    const unbind = bind(board, game)
    return () => { unbind(); board.destroy() }
  })
</script>

<div bind:this={el}></div>
<p>{$game.viewed.turn === 'white' ? 'Juegan blancas' : 'Juegan negras'}</p>`,
  },
  node: {
    label: "Node",
    code: `import { createGame, parsePgn } from '@chess-fw/core'

// Validar jugadas en un servidor: una ilegal nunca entra
const game = createGame()
game.move('e4').ok   // true
game.move('Ke3').ok  // false: no es legal
for (const m of ['e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']) game.move(m)
game.getSnapshot().status // { kind: 'ended', result: '1-0', termination: 'checkmate', winner: 'white' }

// Leer un PGN
const { headers, tree } = parsePgn('[White "Ana"]\\n\\n1. d4 d5 2. c4 *')
headers.White           // 'Ana'
tree.children[0].san    // 'd4'

// Stockfish desde Node (necesita el binario instalado)
import { createEngine } from '@chess-fw/engine'
import { nodeTransport } from '@chess-fw/engine/node'
const engine = createEngine(nodeTransport('stockfish'))
const { bestmove } = await engine.search({ fen: game.getSnapshot().live.fen, depth: 18 })`,
  },
} as const;

export const PACKAGES = [
  { name: "@chess-fw/core", text: "Reglas, partida, análisis con variantes, puzzles (formato de Lichess), editor, PGN completo y relojes. Sin DOM ni Node: corre en cualquier lado." },
  { name: "@chess-fw/board", text: "El tablero para el DOM sin framework: arrastrar o hacer clic, premoves, flechas, insignias de fin de partida y temas como datos." },
  { name: "@chess-fw/react", text: "useGame, useStore, <Board> y <Clock> (que no vuelve a pintar React en cada tic)." },
  { name: "@chess-fw/engine", text: "Cliente UCI con cola, MultiPV y transportes para worker (navegador) y proceso (Node)." },
] as const;
