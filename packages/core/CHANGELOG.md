# @chess-fw/core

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

## 4.0.1

### Patch Changes

-   76e076e: Same code as 4.0.0, published from CI with provenance: `@chess-fw/core@4.0.0` never became available on npm.

## 4.0.0

### Major Changes

-   c701a84: Rewrite as v4: immutable game state behind a `subscribe`/`getSnapshot` store (works with React's `useSyncExternalStore` and Svelte), a move tree with variations addressed by paths, full PGN (headers, FEN, variations, comments, NAGs, `[%clk]`, `[%eval]`, `[%cal]`, `[%csl]`), tick-free clocks, premoves on the live position, and four modes: `createGame`, `createAnalysis`, `createPuzzle` (Lichess format) and `createEditor`. ESM only, no DOM or Node APIs. The v3 classes (`ChessApp`, `ChessEngine`, `EventBus`, `StockfishAdapter`…) and the chess.js type re-exports are removed. Puzzles start before the opponent's move and wait for `advance()`, keep a wrong move as `mistake` until `retry()`, and can `navigate()`.

## 3.0.0

### Major Changes

-   720960e: Cola de prevomes actualizada, si se intenta hacer un premove de una pieza en cola se limpian todos los que hayan para evitar multiples premoves de una sola pieza

## 2.1.2

### Patch Changes

-   76c6c70: chore(core): enhance package.json metadata for better npm indexing and SEO

    -   Updated description to highlight key features (event-driven, PGN/FEN, Stockfish).
    -   Expanded keywords to include highly searched terms (chess-engine, headless-chess, etc.).
    -   Added `homepage` and `bugs` URLs for better NPM quality score.
    -   Added `sideEffects: false` for better tree-shaking support in bundlers.
    -   Added `engines` requirement (node >= 16.0.0).

## 2.1.1

### Patch Changes

-   2e7d9cc: Re-exports types from chess.js

## 2.1.0

### Minor Changes

-   eedc985: # @chess-fw/core — Changelog

    ## v2.1.0 — Enterprise Refactor (2026-07-17)

    > **Tipo de cambio**: `minor` — Nuevas funcionalidades, backward compatible con v2.0.0

    ### ✨ Nuevas funcionalidades

    #### Orientación del tablero

    -   `ChessApp.flipBoard()` — Alterna orientación entre `'w'` y `'b'`
    -   `ChessApp.setBoardOrientation(color)` — Establece orientación directa
    -   `ChessApp.getBoardOrientation()` — Getter de orientación actual
    -   Incluida en `BoardSnapshot.gameState.boardOrientation`

    #### Piezas capturadas y ventaja material

    -   `ChessEngine.getCapturedPieces()` → `{ w: PieceSymbol[], b: PieceSymbol[] }`
        -   `w` = piezas capturadas POR blancas (piezas negras tomadas)
        -   `b` = piezas capturadas POR negras (piezas blancas tomadas)
    -   `ChessEngine.getMaterialAdvantage()` → `{ w: number, b: number }`
        -   Valores estándar: p=1, n=3, b=3, r=5, q=9
    -   Incluido en `BoardSnapshot.material`

    #### Resultado de partida

    -   **Tipo exportado**: `GameResult = { winner: 'w' | 'b' | 'draw', reason: string }`
        -   Razones: `checkmate`, `stalemate`, `timeout`, `resignation`, `draw_agreement`, `insufficient_material`, `fifty_move`, `threefold_repetition`
    -   `ChessEngine.getResult()` → `GameResult | null`
    -   `ChessEngine.setResult(result)` — Para resultados externos (timeout, resign)
    -   Auto-set cuando se detecta `GAME_OVER` en `attemptMove()`

    #### Protocolo de draw/resign

    -   `ChessEngine.resign(color)` — Establece resultado y emite `GAME_OVER`
    -   `ChessEngine.offerDraw()` — Emite `DRAW_OFFERED`
    -   `ChessEngine.acceptDraw()` — Resultado draw por acuerdo + `GAME_OVER`
    -   `ChessEngine.declineDraw()` — Emite `DRAW_DECLINED`
    -   Nuevos eventos: `DRAW_OFFERED`, `DRAW_DECLINED`

    #### Reset de partida

    -   `ChessApp.resetGame(fen?)` — Limpia engine + annotations + interaction

    ### 🐛 Bugfixes

    #### Premoves inteligentes estilo chess.com

    -   `getPremoveDestinationsFor()` reescrito con algoritmo de **alcanzabilidad del rival**:
        -   Peones: capturas diagonales a casillas vacías **solo si** el rival puede mover una pieza allí en su turno
        -   Algoritmo: `chess.moves()` del rival → `Set<casillas alcanzables>` → filtra diagonales
        -   Rendimiento: O(1 clone + ~30 comparaciones) — insignificante
        -   **Elimina falsos positivos**: e.g., c2 ya NO muestra b3/d3 en apertura
        -   Si el premove resulta ilegal al ejecutarse, se cancela automáticamente
    -   Antes: agregaba diagonales vacías incondicionalmente (v2.1.0-alpha)

    #### Cancelación de premoves en InteractionManager

    -   `selectSquare()` caso 2: seleccionar pieza propia en turno ahora limpia premoves pendientes
    -   `selectSquare()` caso 3: click en casilla vacía ahora limpia premoves pendientes
    -   Comportamiento consistente con chess.com/lichess

    #### `nodeCounter` global compartido

    -   Antes: variable `let nodeCounter = 0` a nivel de módulo, compartida entre TODAS las instancias de `ChessApp`
    -   Ahora: cada `GameTree` gestiona su propio contador con `nextNodeId()`
    -   `resetNodeCounter()` mantenido como no-op para backward compat

    #### Evento `VARIATION_SELECTED`

    -   Ahora se emite correctamente en `goToMove()` cuando se navega fuera de la línea principal

    ### 📦 Exports nuevos

    -   `GameResult` (tipo)
    -   Todos los nuevos métodos accesibles vía API pública

    ### ⚠️ Notas de migración desde v2.0.0

    -   **No breaking changes** — todos los métodos nuevos son adiciones
    -   `BoardSnapshot` ahora incluye `material` y `boardOrientation` (campos opcionales)
    -   `resetNodeCounter()` sigue exportado pero es no-op

## 2.0.0

### Major Changes

-   2b2b389: Massive architectural refactoring (v2.0) focused on framework independence, memory safety, and Developer Experience (DX).

    ### Breaking Changes

    -   **Core UI Removal:** `ThemeManager`, `AudioManager`, and the `ThemeConfig` type have been removed. The Core no longer has opinions on square colors, texture URLs, or sounds.
    -   **`SquareData` Changes:** `skinUrl` and `backgroundColor` have been removed. The UI must now rely purely on the `isLight`, `piece.type`, and `piece.color` attributes to render the board.
    -   **Dependency Injection Removed:** The global `Container` singleton and all decorators (`@Service`, `@Inject`, etc.) have been removed. Classes now use explicit constructor injection.

    ### New Features

    -   **New `ChessApp` Facade:** Introduced a main class to initialize the library in a single line (`const app = new ChessApp()`), replacing the cumbersome 8-line manual initialization.
    -   **Multiple Board Support:** Thanks to the removal of the global Singleton, it is now possible to instantiate multiple `ChessApp` instances on the same page in complete isolation, without state collisions.
    -   **Integrated HistoryManager:** The `HistoryManager` methods (`getMoveList()`, `getTotalMoves()`, etc.) have been directly integrated into `ChessEngine` for a flatter API.

    ### Bug Fixes

    -   **Phantom Threefold Repetition (Critical):** Fixed a bug where making "premoves" or invalid moves mutated the live `chess.js` instance, causing false draws due to threefold repetition (`isGameOver() === true`).
    -   **Memory Leaks Resolved:**
        -   `EventBus.on()` now returns a cleanup function (`() => void`), idiomatic for frameworks like React and Vue.
        -   Implemented a teardown pattern (`destroy()`) in `InteractionManager` and `ChessApp` to purge listeners and free memory on unmounts.
