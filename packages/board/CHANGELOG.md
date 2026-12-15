# @chess-fw/board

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
