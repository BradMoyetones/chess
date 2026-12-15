---
"@chess-fw/board": minor
---

`grabColor`: the player's pieces can be picked up off turn, even without premoves. They follow the pointer and go back
when dropped, like chess.com. `bind()` sets it to the player's color while the game is on and the live position is
shown. `onIllegal`: called when a dragged piece is dropped on another square it cannot go to.
