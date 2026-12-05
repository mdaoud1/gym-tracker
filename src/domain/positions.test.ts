import { describe, expect, it } from 'vitest'
import { byName, byPosition, isExactReorder, moveItem, nextPosition } from './index.ts'

const item = (id: string, position: number) => ({ id, position })

describe('Next append position', () => {
  it('is 0 for an empty list', () => {
    expect(nextPosition([])).toBe(0)
  })

  it('is one past the highest position, even with gaps', () => {
    expect(nextPosition([0, 4, 2])).toBe(5)
  })
})

describe('Reorder check', () => {
  it('accepts exactly the current ids in any order', () => {
    expect(isExactReorder(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true)
  })

  it.each([
    ['a missing id', ['a', 'b']],
    ['an unknown id', ['a', 'b', 'x']],
    ['an extra id', ['a', 'b', 'c', 'x']],
    ['a repeated id', ['a', 'b', 'b']],
  ])('rejects %s', (_, ordered) => {
    expect(isExactReorder(['a', 'b', 'c'], ordered)).toBe(false)
  })
})

describe('Moving an item', () => {
  it('moves it one place earlier and renumbers positions 0..n−1', () => {
    const items = [item('a', 0), item('b', 3), item('c', 7)]

    expect(moveItem(items, 'c', -1)).toEqual([item('a', 0), item('c', 1), item('b', 2)])
  })

  it('moves it one place later, using position order rather than input order', () => {
    const items = [item('c', 2), item('a', 0), item('b', 1)]

    expect(moveItem(items, 'a', 1)).toEqual([item('b', 0), item('a', 1), item('c', 2)])
  })

  it('is null at either end or for an unknown id', () => {
    const items = [item('a', 0), item('b', 1)]

    expect(moveItem(items, 'a', -1)).toBeNull()
    expect(moveItem(items, 'b', 1)).toBeNull()
    expect(moveItem(items, 'x', 1)).toBeNull()
  })

  it('moves it several places at once (a drag), either way', () => {
    const items = [item('a', 0), item('b', 1), item('c', 2), item('d', 3)]

    expect(moveItem(items, 'a', 2)).toEqual([item('b', 0), item('c', 1), item('a', 2), item('d', 3)])
    expect(moveItem(items, 'd', -3)).toEqual([item('d', 0), item('a', 1), item('b', 2), item('c', 3)])
  })

  it('is null for no move or a move past either end', () => {
    const items = [item('a', 0), item('b', 1), item('c', 2)]

    expect(moveItem(items, 'b', 0)).toBeNull()
    expect(moveItem(items, 'a', 3)).toBeNull()
    expect(moveItem(items, 'c', -3)).toBeNull()
  })
})

describe('Display order', () => {
  it('sorts by position, ties by id', () => {
    const items = [item('b', 1), item('z', 0), item('a', 1)]

    expect([...items].sort(byPosition)).toEqual([item('z', 0), item('a', 1), item('b', 1)])
  })

  it('sorts names alphabetically ignoring case, ties by id', () => {
    const names = [
      { id: '2', name: 'ppl' },
      { id: '3', name: 'Bro split' },
      { id: '1', name: 'PPL' },
      { id: '4', name: 'arnold' },
    ]

    expect([...names].sort(byName).map((entry) => entry.id)).toEqual(['4', '3', '1', '2'])
  })
})
