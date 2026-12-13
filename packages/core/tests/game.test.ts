import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGame, formatClock } from '../src'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const play = (g: ReturnType<typeof createGame>, ...moves: string[]) => moves.forEach(m => expect(g.move(m).ok).toBe(true))

describe('store contract', () => {
  it('keeps the same snapshot until something changes', () => {
    const g = createGame()
    const a = g.getSnapshot()
    expect(g.getSnapshot()).toBe(a)
    g.navigate('first') // already there: no change
    expect(g.getSnapshot()).toBe(a)
    play(g, 'e4')
    expect(g.getSnapshot()).not.toBe(a)
    expect(g.getSnapshot().version).toBe(a.version + 1)
  })

  it('reuses position views when going back and forth', () => {
    const g = createGame()
    play(g, 'e4', 'e5')
    const live = g.getSnapshot().viewed
    g.navigate('prev')
    g.navigate('next')
    expect(g.getSnapshot().viewed).toBe(live)
  })

  it('calls subscribers right away and once per change', () => {
    const g = createGame()
    const seen: number[] = []
    g.subscribe(s => seen.push(s.version))
    play(g, 'e4')
    expect(seen).toEqual([0, 1])
  })

  it('a throwing listener does not undo or fail the move (v3 bug #1)', async () => {
    const errors: unknown[] = []
    vi.stubGlobal('queueMicrotask', (cb: () => void) => {
      try { cb() } catch (e) { errors.push(e) }
    })
    const g = createGame()
    g.on('move', () => { throw new Error('boom') })
    const r = g.move('e4')
    expect(r.ok).toBe(true)
    expect(g.getSnapshot().live.san).toBe('e4')
    expect(errors).toHaveLength(1)
  })
})

describe('moves and status', () => {
  it('emits a sound hint per move', () => {
    const g = createGame({ fen: 'r3k3/1P6/8/8/8/8/8/R3K2R w KQ - 0 1' })
    const sounds: string[] = []
    g.on('move', e => sounds.push(e.sound))
    play(g, 'O-O', 'Kd7', 'b8=Q', 'Ke7', 'Qxa8')
    expect(sounds).toEqual(['castle', 'move', 'promote', 'move', 'capture'])
  })

  it('rejects illegal and promotion-incomplete moves (v3 bug #3)', () => {
    const g = createGame({ fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' })
    expect(g.move({ from: 'a7', to: 'b8' })).toEqual({ ok: false, reason: 'illegal' })
    expect(g.move({ from: 'a7', to: 'a8' })).toEqual({ ok: false, reason: 'promotion-required' })
  })

  it('ends on mate with an end sound and event', () => {
    const g = createGame()
    const events: string[] = []
    g.on('move', e => events.push(e.sound))
    g.on('end', e => events.push(e.termination))
    play(g, 'f3', 'e5', 'g4', 'Qh4#')
    expect(events.slice(-2)).toEqual(['end', 'checkmate'])
    expect(g.getSnapshot().status).toMatchObject({ result: '0-1', winner: 'black' })
  })

  it('blocks moves after resign, and takeback reopens the game (v3 bug #5)', () => {
    const g = createGame()
    play(g, 'e4')
    g.resign('black')
    expect(g.move('e5')).toEqual({ ok: false, reason: 'game-over' })
    g.takeback()
    expect(g.getSnapshot().status.kind).toBe('playing')
    expect(g.getSnapshot().live.fen).toBe(g.getSnapshot().tree.fen)
  })

  it('draws by threefold repetition, even after navigating (v3 bug #2)', () => {
    const g = createGame()
    play(g, 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6')
    g.navigate('first')
    g.navigate('last')
    play(g, 'Ng1')
    expect(g.getSnapshot().status.kind).toBe('playing')
    play(g, 'Ng8')
    expect(g.getSnapshot().status).toMatchObject({ termination: 'threefold', result: '1/2-1/2' })
  })

  it('moves at the live position while viewing the past, then shows it', () => {
    const g = createGame()
    play(g, 'e4', 'e5')
    g.navigate('first')
    play(g, 'Nf3')
    const s = g.getSnapshot()
    expect(s.path).toBe(s.livePath)
    expect(s.live.san).toBe('Nf3')
  })

  it('counts material against the actual position (v3 bug #7)', () => {
    const g = createGame({ fen: '4k3/8/8/8/8/8/8/QQ2K3 w - - 0 1' })
    expect(g.getSnapshot().live.material).toEqual({ white: { q: 2 }, black: {}, score: 18 })
  })
})

describe('premoves', () => {
  it('queues while waiting and plays after the opponent moves', () => {
    const g2 = createGame({ premove: 'white' })
    play(g2, 'e4', 'e5')
    expect(g2.premove({ from: 'g1', to: 'f3' })).toBe(false) // white to move: no premove
    play(g2, 'Nf3')
    expect(g2.premove({ from: 'f3', to: 'e5' })).toBe(true)
    const premoved: boolean[] = []
    g2.on('move', e => premoved.push(e.premove))
    play(g2, 'Nc6')
    expect(premoved).toEqual([false, true])
    expect(g2.getSnapshot().live.san).toBe('Nxe5')
  })

  it('drops a premove that became illegal', () => {
    const g = createGame({ premove: 'white' })
    play(g, 'e4')
    expect(g.premove({ from: 'e4', to: 'e5' })).toBe(true)
    play(g, 'e5') // blocks the pawn
    expect(g.getSnapshot().premoves).toEqual([])
    expect(g.getSnapshot().live.san).toBe('e5')
  })

  it('never runs a premove on navigation (v3 bug #9)', () => {
    const g = createGame({ premove: 'white' })
    play(g, 'e4')
    g.premove({ from: 'g1', to: 'f3' })
    g.navigate('first')
    g.navigate('last')
    expect(g.getSnapshot().premoves).toHaveLength(1)
    expect(g.getSnapshot().live.san).toBe('e4')
  })
})

describe('clock', () => {
  it('starts after both first moves, adds increment and times out', () => {
    vi.useFakeTimers()
    let t = 0
    const g = createGame({ clock: { initial: 10_000, increment: 1_000 }, now: () => t })
    const ends: string[] = []
    g.on('end', e => ends.push(e.termination))
    play(g, 'e4')
    t = 5_000
    play(g, 'e5')
    expect(g.getSnapshot().clock).toMatchObject({ white: 10_000, black: 10_000, running: 'white' })
    t = 7_000
    play(g, 'Nf3')
    expect(g.getSnapshot().clock).toMatchObject({ white: 9_000, running: 'black' })
    t = 17_000
    vi.advanceTimersByTime(20_000)
    expect(ends).toEqual(['timeout'])
    expect(g.getSnapshot().status).toMatchObject({ result: '1-0', winner: 'white' })
  })

  it('a timeout against a bare king is a draw', () => {
    vi.useFakeTimers()
    let t = 0
    const g = createGame({ fen: '4k3/8/8/8/8/8/8/4K2R w K - 0 1', clock: { initial: 1_000, increment: 0 }, now: () => t })
    play(g, 'Rh2', 'Kd7')
    t = 2_000
    vi.advanceTimersByTime(2_000)
    expect(g.getSnapshot().status).toMatchObject({ termination: 'timeout', result: '1/2-1/2' })
  })

  it('takeback restores the clocks stored on the moves', () => {
    let t = 0
    const g = createGame({ clock: { initial: 60_000, increment: 0 }, now: () => t })
    play(g, 'e4', 'e5')
    t = 10_000
    play(g, 'Nf3')
    g.takeback()
    expect(g.getSnapshot().clock).toMatchObject({ white: 60_000, black: 60_000, running: 'white' })
    g.dispose()
  })
})

describe('pgn', () => {
  it('writes result and clocks and loads back', () => {
    let t = 0
    const g = createGame({ clock: { initial: 60_000, increment: 0 }, now: () => t, headers: { White: 'Ana', Black: 'Luis' } })
    play(g, 'e4', 'e5')
    t = 3_000
    play(g, 'Qh5')
    g.resign('black')
    const pgn = g.pgn()
    expect(pgn).toContain('[Result "1-0"]')
    expect(pgn).toContain('2. Qh5 { [%clk 0:00:57] } 1-0')
    const back = createGame({ pgn })
    expect(back.getSnapshot().live.san).toBe('Qh5')
    expect(back.getSnapshot().status).toMatchObject({ kind: 'ended', result: '1-0' })
  })
})

describe('formatClock', () => {
  it('shows hours, minutes and tenths under ten seconds', () => {
    expect(formatClock(3_909_000)).toBe('1:05:09')
    expect(formatClock(299_000)).toBe('4:59')
    expect(formatClock(9_401)).toBe('0:09.5')
    expect(formatClock(10_000)).toBe('0:10')
    expect(formatClock(0)).toBe('0:00.0')
    expect(formatClock(-5)).toBe('0:00.0')
  })
})
