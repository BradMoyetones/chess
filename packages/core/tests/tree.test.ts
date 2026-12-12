import { describe, expect, it } from 'vitest'
import { START_FEN } from '../src/rules'
import { addChild, createRoot, idOf, isMainline, nodeAt, promoteAt, removeAt, type TreeNode } from '../src/tree'

const node = (uci: string, ply: number): TreeNode => ({ id: idOf(uci), ply, fen: '', san: uci, uci, children: [] })

// root ─ e4 ─ e5 ─ Nf3
//            └ c5 ─ Nf3 (variation)
function sample() {
  let t = createRoot(START_FEN)
  const e4 = idOf('e2e4'), e5 = idOf('e7e5'), c5 = idOf('c7c5'), nf3 = idOf('g1f3')
  t = addChild(t, '', node('e2e4', 1))
  t = addChild(t, e4, node('e7e5', 2))
  t = addChild(t, e4 + e5, node('g1f3', 3))
  t = addChild(t, e4, node('c7c5', 2))
  t = addChild(t, e4 + c5, node('g1f3', 3))
  return { t, e4, e5, c5, nf3 }
}

describe('tree', () => {
  it('gives every move, promotions included, its own two-char id', () => {
    const ids = ['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n', 'a7a8', 'e2e4'].map(idOf)
    expect(new Set(ids).size).toBe(6)
    expect(ids.every(id => id.length === 2)).toBe(true)
  })

  it('reuses a child played twice', () => {
    const { t, e4 } = sample()
    expect(addChild(t, '', node('e2e4', 1))).toBe(t)
    expect(nodeAt(t, e4)!.children).toHaveLength(2)
  })

  it('keeps untouched subtrees by identity', () => {
    const { t, e4, e5, c5 } = sample()
    const next = addChild(t, e4 + c5 + idOf('g1f3'), node('b8c6', 4))
    expect(nodeAt(next, e4 + e5)).toBe(nodeAt(t, e4 + e5))
    expect(next).not.toBe(t)
  })

  it('knows a deep variation is not main line', () => {
    const { t, e4, e5, c5, nf3 } = sample()
    expect(isMainline(t, e4 + e5 + nf3)).toBe(true)
    expect(isMainline(t, e4 + c5 + nf3)).toBe(false)
  })

  it('promotes a variation and removes nodes', () => {
    const { t, e4, c5, nf3 } = sample()
    const promoted = promoteAt(t, e4 + c5 + nf3)
    expect(isMainline(promoted, e4 + c5 + nf3)).toBe(true)
    expect(nodeAt(removeAt(t, e4 + c5), e4 + c5)).toBeUndefined()
  })
})
