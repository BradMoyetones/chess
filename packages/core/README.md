# @chess-fw/core

Framework-agnostic chess core. It holds the rules, the game state and the modes (play, analysis, puzzle, editor), and hands every UI ready-to-render data through one store contract. It has no DOM, audio or Node APIs, so the same code runs in React, Preact, Svelte, vanilla JS and on a Node server.

```bash
pnpm add @chess-fw/core
```

## The store contract

Every mode is a store:

```ts
store.getSnapshot()          // same object until something changes
store.subscribe(listener)    // called right away and after every change; returns unsubscribe
store.on('move', handler)    // one-off effects: sounds, animations, network
```

Snapshots are immutable and share structure: a field that didn't change keeps its identity, so UIs re-render only what changed.

## Playing a game

```ts
import { createGame } from '@chess-fw/core'

const game = createGame({ clock: { initial: 180_000, increment: 2_000 }, premove: 'white' })

game.move('e4')                          // SAN, UCI ('e2e4') or { from, to, promotion }
game.on('move', ({ move, sound }) => play(sound))   // 'move' | 'capture' | 'castle' | 'check' | 'promote' | 'end'
game.on('end', ({ result, termination }) => …)

const s = game.getSnapshot()
s.live.dests      // Map of legal destinations for the board
s.viewed          // the position being looked at (navigate without touching the live game)
s.status          // { kind: 'playing' } | { kind: 'ended', result, termination, winner }
```

`live` and `viewed` are `PositionView`s: FEN, turn, pieces, legal destinations, checked king square, last move, SAN, ply, material imbalance and any end the position decides (mate, stalemate, insufficient material, 50 moves). Threefold repetition, resignation, draw by agreement, abort and timeouts are decided by the game.

Navigation (`game.navigate('prev' | 'next' | 'first' | 'last' | path)`) only changes `viewed`. Moves are always played on the live position.

### Clocks without ticks

`snapshot.clock` changes only on moves, pauses and timeouts. Draw the countdown yourself, outside your framework's state:

```ts
import { remaining } from '@chess-fw/core'

function frame() {
  const { clock } = game.getSnapshot()
  if (clock) el.textContent = format(remaining(clock, 'white', Date.now()))
  requestAnimationFrame(frame)
}
```

The game ends itself on a flag (a draw if the opponent cannot mate). For online play, `game.setClock()` takes the server's times and `game.end()` its result.

### Premoves

With `premove: color`, `snapshot.premoveDests` lists where that side may drag while it waits, `game.premove()` queues a move, and the queue runs right after the opponent's move. Premoves never run on navigation.

## Analysis, puzzles and the editor

```ts
import { createAnalysis, createPuzzle, createEditor } from '@chess-fw/core'

const analysis = createAnalysis({ pgn })   // variations, promote/remove, comments, NAGs, arrows
analysis.move('c5')                        // plays at the viewed node, creating a variation
analysis.pgn()

const puzzle = createPuzzle({ fen, moves: ['g8h8', 'a1a8'] })   // Lichess format
puzzle.advance()        // plays the pending opponent move: the app picks the pause (snapshot.pending)
puzzle.move('a1a8')     // a wrong move returns { ok: false, reason: 'wrong' }; it shows as snapshot.mistake
puzzle.retry()          // takes the wrong move back
puzzle.navigate('prev') // look back and forward without losing the live line
puzzle.hint()

const editor = createEditor()
editor.put('e4', { color: 'white', role: 'q' })
editor.getSnapshot().fen      // with .valid telling whether it is playable
```

## PGN

`parsePgn()` and `writePgn()` handle headers, `[FEN]` starts, variations, comments, NAGs and the `[%clk]`, `[%eval]`, `[%cal]` and `[%csl]` annotations.

## React

```tsx
import { useSyncExternalStore } from 'react'

const turn = useSyncExternalStore(game.subscribe, () => game.getSnapshot().live.turn)
```

`@chess-fw/react` (coming next) adds selectors and a `<Board>` that updates without re-rendering your components.

## License

MIT
