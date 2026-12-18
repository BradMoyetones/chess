import { bind, createBoard, type BindOptions, type Board as BoardApi, type BoardOptions, type PieceSet, type Playable } from '@chess-fw/board'
import { formatClock, remaining, type ClockState, type Color, type Readable } from '@chess-fw/core'
import { useEffect, useLayoutEffect, useReducer, useRef, useSyncExternalStore, type CSSProperties, type ReactElement, type Ref } from 'react'

const self = <S,>(s: S) => s

/**
 * Reads a store snapshot, or a part of it, and re-renders only when that part changes.
 * `select` must return a piece of the snapshot (or a primitive), never a new object.
 */
export function useStore<S, T = S>(store: Readable<S>, select: (snapshot: S) => T = self as (snapshot: S) => T): T {
  const get = () => select(store.getSnapshot())
  return useSyncExternalStore(store.subscribe, get, get)
}

/**
 * Creates a game, analysis, puzzle or editor once and disposes it on unmount.
 * To start over, call the store's `load()` or give the component a new `key`.
 */
export function useGame<T extends { dispose(): void }>(create: () => T): T {
  const slot = useRef<{ store: T; disposed: boolean } | null>(null)
  slot.current ??= { store: create(), disposed: false }
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    // StrictMode unmounts once before the real mount: replace the store that cleanup disposed.
    if (slot.current!.disposed) {
      slot.current = { store: create(), disposed: false }
      rerender()
    }
    const current = slot.current!
    return () => {
      current.store.dispose()
      current.disposed = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once by design
  }, [])
  return slot.current.store
}

export interface BoardProps extends Partial<BoardOptions>, BindOptions {
  readonly pieceSet: PieceSet
  /** A game, analysis or puzzle: the board then follows it and sends moves to it. */
  readonly store?: Playable
  readonly className?: string
  readonly style?: CSSProperties
  /** The board itself, for what props cannot do, such as dragNew() from an editor's spare pieces. */
  readonly ref?: Ref<BoardApi>
}

const setRef = <T,>(ref: Ref<T> | undefined, value: T | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

/** The @chess-fw/board element. Give theme and pieceSet stable references: a new object redraws the board. */
export function Board({ store, color, className, style, ref, ...options }: BoardProps): ReactElement {
  const host = useRef<HTMLDivElement>(null)
  const board = useRef<BoardApi | null>(null)
  // Props left out must not overwrite what bind() set, so only defined ones pass through.
  const defined = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)) as unknown as BoardOptions

  useLayoutEffect(() => {
    const b = createBoard(host.current!, defined)
    board.current = b
    setRef(ref, b)
    return () => {
      setRef(ref, null)
      board.current = null
      b.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- later props go through set()
  }, [])
  useLayoutEffect(() => board.current?.set(defined))
  useLayoutEffect(() => (store ? bind(board.current!, store, color ? { color } : {}) : undefined), [store, color])

  return <div ref={host} className={className} style={style} />
}

export interface ClockProps {
  readonly store: Readable<{ readonly clock: ClockState | null }>
  readonly color: Color
  readonly format?: (ms: number) => string
  readonly className?: string
  readonly style?: CSSProperties
}

/**
 * A countdown that writes its own text on animation frames: the store and React stay idle while it ticks.
 * It sets `data-running` while its side's time runs, for styling.
 */
export function Clock({ store, color, format = formatClock, className, style }: ClockProps): ReactElement {
  const el = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = el.current!
    let frame = 0
    const draw = () => {
      const clock = store.getSnapshot().clock
      const text = clock ? format(remaining(clock, color, Date.now())) : ''
      if (node.textContent !== text) node.textContent = text
      const running = clock?.running === color
      node.toggleAttribute('data-running', running)
      frame = running ? requestAnimationFrame(draw) : 0
    }
    const off = store.subscribe(() => {
      cancelAnimationFrame(frame)
      draw()
    })
    return () => {
      off()
      cancelAnimationFrame(frame)
    }
  }, [store, color, format])
  return <span ref={el} role="timer" className={className} style={style} />
}
