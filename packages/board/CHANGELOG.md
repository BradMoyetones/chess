# @chess-fw/board

## 4.2.0

### Minor Changes

-   8b2ff8a: Position editing on the board. `onDropOff`: a piece dropped off the board is removed. `dragNew(piece, event)` drags a
    piece that is not on the board (a reserve) and `onDrop` places it. `onSquareTap`: a square pressed and released
    without a drag, or Enter. `onRightClick` replaces the drawn shapes. Squares, highlights and right-click squares are
    drawn as crisp SVG, so they line up; with an integer square size they meet edge to edge. `Badge.animate: false` shows a
    badge in the corner at once, as a marker while stepping through moves. The promotion picker no longer leaves the board
    shaded after a choice or a cancel. `@chess-fw/react`: `<Board ref>` gives the board. `@chess-fw/core`: the editor sets
    and reads the en passant square (`setEnPassant`, `enPassantSquares`), and `attackers(fen, square, color)` lists the
    pieces of a color that hit a square.

## 4.1.0

### Minor Changes

-   d114eec: `grabColor`: the player's pieces can be picked up off turn, even without premoves. They follow the pointer and go back
    when dropped, like chess.com. `bind()` sets it to the player's color while the game is on and the live position is
    shown. `onIllegal`: called when a dragged piece is dropped on another square it cannot go to.

## 4.0.1

### Patch Changes

-   Updated dependencies [76e076e]
    -   @chess-fw/core@4.0.1

## 4.0.0

### Minor Changes

-   900db37: First release: a framework-agnostic DOM chessboard and its React bindings. The board grabs pieces on press, drops without animation, draws arrows on release, and has `moveMethod`, `showDests`, `showLastMove`, `autoQueen`, animated end-of-game `badges` and coloured `marks`.

### Patch Changes

-   Updated dependencies [c701a84]
    -   @chess-fw/core@4.0.0
