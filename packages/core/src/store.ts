// Timers and microtasks exist in every JS runtime, but ES2022 lib types don't declare them.
declare function queueMicrotask(cb: () => void): void

export type Unsubscribe = () => void

/** The store contract shared by React's useSyncExternalStore and Svelte stores. */
export interface Readable<S> {
  getSnapshot(): S
  /** Calls `listener` right away and after every change. Returns an unsubscribe function. */
  subscribe(listener: (snapshot: S) => void): Unsubscribe
}

export interface Emitter<E> {
  on<K extends keyof E>(event: K, listener: (payload: E[K]) => void): Unsubscribe
}

// A throwing listener must not break the state change that triggered it: rethrow it later.
const isolate = (fn: () => void): void => {
  try {
    fn()
  } catch (error) {
    queueMicrotask(() => {
      throw error
    })
  }
}

export interface Store<S extends { version: number }, E> extends Readable<S>, Emitter<E> {
  /** Replaces the state, then emits the queued events, then notifies subscribers once. */
  commit(next: Omit<S, 'version'>, events?: ReadonlyArray<Event<E>>): void
  clear(): void
}

export type Event<E> = { [K in keyof E]: [K, E[K]] }[keyof E]

export function createStore<S extends { version: number }, E>(initial: Omit<S, 'version'>): Store<S, E> {
  let state = { ...initial, version: 0 } as S
  const subscribers = new Set<(s: S) => void>()
  const listeners = new Map<keyof E, Set<(payload: never) => void>>()

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      subscribers.add(listener)
      isolate(() => listener(state))
      return () => void subscribers.delete(listener)
    },
    on(event, listener) {
      const set = listeners.get(event) ?? new Set()
      listeners.set(event, set)
      set.add(listener as (payload: never) => void)
      return () => void set.delete(listener as (payload: never) => void)
    },
    commit(next, events = []) {
      state = { ...next, version: state.version + 1 } as S
      for (const [name, payload] of events)
        for (const listener of listeners.get(name) ?? []) isolate(() => (listener as (p: unknown) => void)(payload))
      for (const subscriber of subscribers) isolate(() => subscriber(state))
    },
    clear() {
      subscribers.clear()
      listeners.clear()
    },
  }
}
