import type { Color } from './types'

/**
 * Clock state without ticks: remaining time is stored at `since` and computed on demand.
 * The store changes only on moves, pauses and timeouts; UIs draw the countdown themselves.
 */
export interface ClockState {
  readonly white: number
  readonly black: number
  readonly increment: number
  /** Side whose time is running, or null when paused. */
  readonly running: Color | null
  /** Timestamp (ms) when `running` started. */
  readonly since: number
}

export interface ClockConfig {
  /** Initial time per side, in ms. */
  readonly initial: number
  /** Added to the mover after each move while the clock runs, in ms. */
  readonly increment: number
}

export const createClock = ({ initial, increment }: ClockConfig): ClockState => ({
  white: initial,
  black: initial,
  increment,
  running: null,
  since: 0,
})

/** Time left for `color` at `now`, never below zero. */
export function remaining(clock: ClockState, color: Color, now: number): number {
  const base = clock[color]
  return Math.max(0, clock.running === color ? base - (now - clock.since) : base)
}

/** `mover` just moved: charge the elapsed time, add the increment, and run `next` (or nobody). */
export function press(clock: ClockState, mover: Color, next: Color | null, now: number): ClockState {
  const running = clock.running === mover
  const left = remaining(clock, mover, now) + (running ? clock.increment : 0)
  return { ...clock, [mover]: left, running: next, since: now }
}

export function pause(clock: ClockState, now: number): ClockState {
  if (!clock.running) return clock
  return { ...clock, [clock.running]: remaining(clock, clock.running, now), running: null, since: now }
}
