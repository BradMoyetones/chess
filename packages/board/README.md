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

Moves feel like chess.com: the grabbed piece centres on the pointer at once, drops and cancelled drags land instantly and only click moves (and the app's moves) slide. Arrows appear when the right button is released.

| Option | What it does |
| --- | --- |
| `moveMethod` | `'both'` (default), `'drag'` or `'click'` |
| `showDests`, `showLastMove` | destination dots and last-move highlight (both on by default) |
| `autoQueen` | promote to the first of `promotionRoles` without asking; holding Alt asks anyway |
| `coordinates` | `true` / `'inside'`, `'outside'` (the host leaves room) or `false` |
| `animation` | ms for click and app moves; 0 turns it off |
| `badges` | end-of-game markers: tint, label, then a round badge in the corner |
| `marks` | squares tinted in their own colour, such as a wrong puzzle move |
| `grabColor` | whose pieces can be picked up when they cannot move now (off turn): they follow the pointer and go back. `bind()` sets the player's colour |
| `onIllegal` | called when a dragged piece is dropped on another square it cannot go to |
