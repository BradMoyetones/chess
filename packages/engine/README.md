# @chess-fw/engine

A UCI client for chess engines such as Stockfish. It does not ship an engine: you bring the worker script or binary.

```ts
import { createEngine } from '@chess-fw/engine'
import { workerTransport } from '@chess-fw/engine/worker' // browser
// import { nodeTransport } from '@chess-fw/engine/node'  // Node: nodeTransport('stockfish')

const engine = createEngine(workerTransport('/engine/stockfish.js'), { options: { Hash: 32 } })
const { bestmove, lines } = await engine.search({
  fen,
  depth: 18,
  multiPv: 3,
  onInfo: lines => drawArrows(lines), // live updates, best line first
})
```

- Searches are queued: each one runs alone and resolves with its own `bestmove`.
- Evaluations are from white's side (`{ cp }` or `{ mate }`), like the rest of @chess-fw.
- `stop()` ends the running search with what it has and rejects queued ones; `timeout` limits a search; an engine that stops answering or dies rejects with `EngineError`.
- `setOptions({ 'Skill Level': 5 })` between searches tunes bots.
