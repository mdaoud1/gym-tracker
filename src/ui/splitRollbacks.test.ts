import { describe, expect, it } from 'vitest'
import { restoreRemoved, restoreRemovedSplit, undoActive, undoFields, undoMove } from './splitRollbacks.ts'

const split = (id: string, name: string, isActive = false) => ({ id, name, isActive, days: [] })
const day = (id: string, position: number, name = id) => ({ id, name, position })

describe('Undoing a failed field change', () => {
  it('puts the previous value back when the item still shows the failed value', () => {
    const items = [day('a', 0, 'Push'), day('b', 1, 'Pull')]

    expect(undoFields(items, 'a', { name: 'Push' }, { name: 'Chest' })).toEqual([day('a', 0, 'Chest'), day('b', 1, 'Pull')])
  })

  it('keeps a later edit made while the failed save was pending', () => {
    // Renamed Chest → Push (fails late), then Push → Upper (saved).
    const items = [day('a', 0, 'Upper')]

    expect(undoFields(items, 'a', { name: 'Push' }, { name: 'Chest' })).toEqual([day('a', 0, 'Upper')])
  })

  it('compares every changed field (targets)', () => {
    const items = [{ id: 'x', position: 0, targetSets: 4, targetReps: 8 }]

    expect(undoFields(items, 'x', { targetSets: 4, targetReps: 10 }, { targetSets: 3, targetReps: 10 })).toBe(items)
    expect(undoFields(items, 'x', { targetSets: 4, targetReps: 8 }, { targetSets: 3, targetReps: 10 })).toEqual([
      { id: 'x', position: 0, targetSets: 3, targetReps: 10 },
    ])
  })
})

describe('Undoing a failed active split change', () => {
  it('makes the previously active split active again', () => {
    const splits = [split('a', 'A'), split('b', 'B', true)]

    expect(undoActive(splits, 'b', 'a')).toEqual([split('a', 'A', true), split('b', 'B')])
  })

  it('keeps a later active split change', () => {
    const splits = [split('a', 'A'), split('b', 'B'), split('c', 'C', true)]

    expect(undoActive(splits, 'b', 'a')).toBe(splits)
  })

  it('undoes "make inactive" back to the split that was active', () => {
    const splits = [split('a', 'A'), split('b', 'B')]

    expect(undoActive(splits, null, 'b')).toEqual([split('a', 'A'), split('b', 'B', true)])
  })
})

describe('Restoring a split whose delete failed', () => {
  it('puts it back in name order', () => {
    const splits = [split('a', 'Arnold'), split('c', 'PPL')]

    expect(restoreRemovedSplit(splits, split('b', 'bro'))).toEqual([split('a', 'Arnold'), split('b', 'bro'), split('c', 'PPL')])
  })

  it('puts it back inactive when another split became active meanwhile', () => {
    const splits = [split('a', 'Arnold', true)]

    expect(restoreRemovedSplit(splits, split('b', 'Bro', true))).toEqual([split('a', 'Arnold', true), split('b', 'Bro')])
  })

  it('keeps it active when no other split is active', () => {
    expect(restoreRemovedSplit([split('a', 'Arnold')], split('b', 'Bro', true))).toEqual([
      split('a', 'Arnold'),
      split('b', 'Bro', true),
    ])
  })

  it('does not add it twice', () => {
    const splits = [split('b', 'Bro')]

    expect(restoreRemovedSplit(splits, split('b', 'Bro'))).toBe(splits)
  })
})

describe('Restoring a split day or exercise whose delete failed', () => {
  it('puts it back in position order, once', () => {
    const items = [day('a', 0), day('c', 2)]

    expect(restoreRemoved(items, day('b', 1))).toEqual([day('a', 0), day('b', 1), day('c', 2)])
    expect(restoreRemoved([day('b', 1)], day('b', 1))).toEqual([day('b', 1)])
  })
})

describe('Undoing a failed move', () => {
  it('puts the previous positions back when the order is still the failed one', () => {
    const previous = [day('a', 0), day('b', 1), day('c', 2)]
    const current = [day('b', 0, 'B renamed'), day('a', 1), day('c', 2)]

    expect(undoMove(current, ['b', 'a', 'c'], previous)).toEqual([day('a', 0), day('b', 1, 'B renamed'), day('c', 2)])
  })

  it('is null when the order changed since (the caller reloads)', () => {
    const previous = [day('a', 0), day('b', 1), day('c', 2)]
    const current = [day('b', 0), day('c', 1), day('a', 2)]

    expect(undoMove(current, ['b', 'a', 'c'], previous)).toBeNull()
  })
})
