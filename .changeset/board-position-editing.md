---
"@chess-fw/board": minor
"@chess-fw/react": minor
"@chess-fw/core": minor
---

Position editing on the board. `onDropOff`: a piece dropped off the board is removed. `dragNew(piece, event)` drags a
piece that is not on the board (a reserve) and `onDrop` places it. `onSquareTap`: a square pressed and released
without a drag, or Enter. `onRightClick` replaces the drawn shapes. Squares, highlights and right-click squares are
drawn as crisp SVG, so they line up; with an integer square size they meet edge to edge. `Badge.animate: false` shows a
badge in the corner at once, as a marker while stepping through moves. The promotion picker no longer leaves the board
shaded after a choice or a cancel. `@chess-fw/react`: `<Board ref>` gives the board. `@chess-fw/core`: the editor sets
and reads the en passant square (`setEnPassant`, `enPassantSquares`), and `attackers(fen, square, color)` lists the
pieces of a color that hit a square.
