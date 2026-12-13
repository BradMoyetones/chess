# @chess-fw/react

React bindings for `@chess-fw/core` and `@chess-fw/board`.

```tsx
import { createGame } from '@chess-fw/core'
import { Board, Clock, useGame, useStore } from '@chess-fw/react'

function Play() {
  const game = useGame(() => createGame({ clock: { initial: 180_000, increment: 2_000 } }))
  const status = useStore(game, s => s.status)
  return (
    <>
      <Board store={game} color="white" pieceSet={PIECES} />
      <Clock store={game} color="white" />
      {status.kind === 'ended' && <p>{status.result}</p>}
    </>
  )
}
```

- `useStore(store, select)` re-renders only when the selected part changes; `select` must return a part of the snapshot, not a new object.
- `<Clock>` draws its own countdown: a ticking clock causes no React renders.
- `useGame` creates the store once and disposes it on unmount (StrictMode-safe).
