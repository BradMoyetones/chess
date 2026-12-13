import { describe, expect, it } from 'vitest'
import { createEngine, EngineError, parseInfo, type Transport } from '../src'
import { nodeTransport } from '../src/node'

/** An in-memory UCI engine. `go` with a depth answers at once; `go` alone waits for `stop`. Each search plays the next move of `bestmoves`. */
function fake(bestmoves = ['e2e4', 'd2d4', 'c2c4'], { silent = false } = {}) {
  const sent: string[] = []
  let out: (line: string) => void = () => undefined
  let exit: (error: Error) => void = () => undefined
  let searches = 0
  let pending: string | null = null
  const reply = (...lines: string[]) => queueMicrotask(() => lines.forEach(l => out(l)))
  const transport: Transport = {
    send(line) {
      sent.push(line)
      if (silent) return
      if (line === 'uci') reply('id name Fake 1', 'option name MultiPV type spin default 1 min 1 max 500', 'uciok')
      if (line === 'isready') reply('readyok')
      if (line.startsWith('go')) {
        const best = bestmoves[searches++ % bestmoves.length]!
        const info = [
          `info depth 3 seldepth 4 multipv 1 score cp 40 lowerbound nodes 10 pv ${best}`,
          `info depth 3 seldepth 4 multipv 1 score cp 35 nodes 100 nps 1000 time 5 pv ${best} e7e5`,
          `info depth 3 multipv 2 score mate -2 nodes 100 pv a2a3 e7e5`,
        ]
        if (line === 'go') {
          pending = best
          reply(...info.slice(0, 2))
        } else reply(...info, `bestmove ${best} ponder e7e5`)
      }
      if (line === 'stop' && pending) {
        reply(`bestmove ${pending}`)
        pending = null
      }
    },
    listen(onLine, onExit) {
      out = onLine
      exit = onExit
    },
    terminate: () => sent.push('<terminated>'),
  }
  return { transport, sent, die: () => exit(new Error('crashed')) }
}

describe('parseInfo', () => {
  it('reads scores from white’s side and skips bounds', () => {
    expect(parseInfo('info depth 12 multipv 2 score cp 31 nodes 5 pv e2e4 e7e5', false)).toEqual({
      multiPv: 2,
      depth: 12,
      eval: { cp: -31 },
      pv: ['e2e4', 'e7e5'],
      nodes: 5,
    })
    expect(parseInfo('info depth 9 score mate 3 pv h5f7', true)?.eval).toEqual({ mate: 3 })
    expect(parseInfo('info depth 9 score cp 3 upperbound pv h5f7', true)).toBeNull()
    expect(parseInfo('info depth 9 currmove e2e4 currmovenumber 1', true)).toBeNull()
  })
})

describe('engine', () => {
  it('handshakes, sends options and reports its name', async () => {
    const f = fake()
    const engine = createEngine(f.transport, { options: { Threads: 2, Hash: 64 } })
    expect(await engine.ready).toEqual({ name: 'Fake 1' })
    expect(f.sent).toEqual(['uci', 'setoption name Threads value 2', 'setoption name Hash value 64', 'isready'])
  })

  it('gives each queued search its own bestmove', async () => {
    const engine = createEngine(fake().transport)
    const [a, b] = await Promise.all([engine.search({ depth: 3 }), engine.search({ depth: 3, moves: ['e2e4'] })])
    expect(a.bestmove).toBe('e2e4')
    expect(a.ponder).toBe('e7e5')
    expect(b.bestmove).toBe('d2d4')
  })

  it('reports MultiPV lines from white’s side, setting the option only when it changes', async () => {
    const f = fake()
    const engine = createEngine(f.transport)
    const updates: number[] = []
    // Black to move: the engine's "+35 for me" is -35 for white.
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    const r = await engine.search({ fen, depth: 3, multiPv: 2, onInfo: lines => updates.push(lines.length) })
    expect(r.lines.map(l => l.eval)).toEqual([{ cp: -35 }, { mate: 2 }])
    expect(updates).toEqual([1, 2])
    await engine.search({ fen, depth: 3, multiPv: 2 })
    expect(f.sent.filter(l => l.startsWith('setoption'))).toEqual(['setoption name MultiPV value 2'])
    expect(f.sent).toContain(`position fen ${fen}`)
  })

  it('stop resolves the running search and rejects the queued ones', async () => {
    const engine = createEngine(fake().transport)
    const running = engine.search({})
    const queued = engine.search({ depth: 3 })
    await engine.ready
    await new Promise(r => setTimeout(r, 0))
    engine.stop()
    expect((await running).bestmove).toBe('e2e4')
    await expect(queued).rejects.toMatchObject({ reason: 'stopped' })
    expect((await engine.search({ depth: 3 })).bestmove).toBe('d2d4')
  })

  it('stops a search at its timeout', async () => {
    const engine = createEngine(fake().transport)
    const r = await engine.search({ timeout: 20 })
    expect(r.bestmove).toBe('e2e4')
    expect(r.lines[0]?.depth).toBe(3)
  })

  it('rejects everything once the engine dies', async () => {
    const f = fake()
    const engine = createEngine(f.transport)
    const running = engine.search({})
    await engine.ready
    f.die()
    await expect(running).rejects.toBeInstanceOf(EngineError)
    await expect(engine.search({ depth: 1 })).rejects.toMatchObject({ reason: 'exited' })
  })

  it('times out an engine that never answers', async () => {
    const f = fake([], { silent: true })
    const engine = createEngine(f.transport, { timeout: 20 })
    await expect(engine.ready).rejects.toMatchObject({ reason: 'timeout' })
    expect(f.sent).toContain('<terminated>')
  })
})

describe('nodeTransport', () => {
  it('talks UCI to a child process', async () => {
    const script = `require('readline').createInterface({input:process.stdin}).on('line',l=>{
      if(l==='uci')console.log('id name Child\\nuciok');if(l==='isready')console.log('readyok')
      if(l.startsWith('go'))console.log('info depth 1 score cp 12 pv g1f3\\nbestmove g1f3');if(l==='quit')process.exit(0)})`
    const engine = createEngine(nodeTransport(process.execPath, ['-e', script]))
    expect(await engine.ready).toEqual({ name: 'Child' })
    expect(await engine.search({ depth: 1 })).toMatchObject({ bestmove: 'g1f3', lines: [{ eval: { cp: 12 } }] })
    engine.quit()
  })
})
