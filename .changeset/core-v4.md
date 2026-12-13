---
'@chess-fw/core': major
---

Rewrite as v4: immutable game state behind a `subscribe`/`getSnapshot` store (works with React's `useSyncExternalStore` and Svelte), a move tree with variations addressed by paths, full PGN (headers, FEN, variations, comments, NAGs, `[%clk]`, `[%eval]`, `[%cal]`, `[%csl]`), tick-free clocks, premoves on the live position, and four modes: `createGame`, `createAnalysis`, `createPuzzle` (Lichess format) and `createEditor`. ESM only, no DOM or Node APIs. The v3 classes (`ChessApp`, `ChessEngine`, `EventBus`, `StockfishAdapter`…) and the chess.js type re-exports are removed. Puzzles start before the opponent's move and wait for `advance()`, keep a wrong move as `mistake` until `retry()`, and can `navigate()`.
