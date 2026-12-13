# @chess-fw/board

A chessboard for the DOM with no framework: pieces keep their identity and animate, click and drag moves, premoves, arrows and circles (right-click), promotion picker and keyboard play. Themes and piece sets are plain data: CSS colors, a whole-board image or per-square textures.

```ts
import { createGame } from '@chess-fw/core'
import { bind, createBoard } from '@chess-fw/board'

const game = createGame({ clock: { initial: 180_000, increment: 2_000 } })
const board = createBoard(document.getElementById('board')!, {
  pieceSet: { id: 'mine', name: 'Mine', url: '/pieces/{c}{Role}.svg' },
})
bind(board, game) // the board follows the game and sends moves to it
```

`board.set({...})` changes any option; only what changed is redrawn.
