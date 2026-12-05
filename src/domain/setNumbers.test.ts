import { describe, expect, it } from 'vitest'
import { newSetCompletedAt, newSetNumber, nextSetNumber, renumberSets, withSetInserted } from './index.ts'

describe('Next set number', () => {
  it('is 1 when the exercise has no sets yet', () => {
    expect(nextSetNumber([])).toBe(1)
  })

  it('is one more than the highest set number', () => {
    expect(nextSetNumber([{ setNumber: 1 }, { setNumber: 2 }, { setNumber: 3 }])).toBe(4)
  })

  it('follows the highest set number whatever the order', () => {
    expect(nextSetNumber([{ setNumber: 2 }, { setNumber: 5 }, { setNumber: 1 }])).toBe(6)
  })
})

describe('Renumber sets', () => {
  it('numbers the sets 1..n in their current order, keeping their other fields', () => {
    expect(
      renumberSets([
        { id: 'a', setNumber: 1, reps: 5 },
        { id: 'c', setNumber: 3, reps: 3 },
        { id: 'd', setNumber: 4, reps: 1 },
      ]),
    ).toEqual([
      { id: 'a', setNumber: 1, reps: 5 },
      { id: 'c', setNumber: 2, reps: 3 },
      { id: 'd', setNumber: 3, reps: 1 },
    ])
  })

  it('is empty for no sets', () => {
    expect(renumberSets([])).toEqual([])
  })
})

describe('New set completed at', () => {
  const now = '2026-12-04T18:30:00.000Z'

  it('is now while the workout is in progress', () => {
    expect(newSetCompletedAt({ endedAt: null }, now)).toBe(now)
  })

  it("is the workout's end when it is finished, so a late set never looks newer than later workouts", () => {
    expect(newSetCompletedAt({ endedAt: '2026-11-20T19:05:00.000Z' }, now)).toBe('2026-11-20T19:05:00.000Z')
  })
})

describe('Where a newly logged set goes', () => {
  const w = (id: string, setNumber: number) => ({ id, setNumber, isWarmup: true })
  const s = (id: string, setNumber: number) => ({ id, setNumber, isWarmup: false })

  it('a working set goes at the end', () => {
    expect(newSetNumber([w('a', 1), s('b', 2)], false)).toBe(3)
    expect(newSetNumber([], false)).toBe(1)
  })

  it('a warm-up goes before the first working set, whenever it is added', () => {
    expect(newSetNumber([s('a', 1)], true)).toBe(1)
    expect(newSetNumber([w('a', 1), s('b', 2)], true)).toBe(2)
    expect(newSetNumber([w('a', 1), s('b', 2), s('c', 3)], true)).toBe(2)
  })

  it('a warm-up goes at the end when there is no working set yet', () => {
    expect(newSetNumber([], true)).toBe(1)
    expect(newSetNumber([w('a', 1)], true)).toBe(2)
  })

  it('inserting moves the sets at and after its number down one, keeping 1..n in order', () => {
    // A warm-up and set 1, then another warm-up: first warm-up stays 1, new one is 2, the working set is 3.
    expect(withSetInserted([w('a', 1), s('b', 2)], w('new', 2))).toEqual([w('a', 1), w('new', 2), s('b', 3)])
    expect(withSetInserted([s('a', 1)], w('new', 1))).toEqual([w('new', 1), s('a', 2)])
    expect(withSetInserted([s('a', 1)], s('new', 2))).toEqual([s('a', 1), s('new', 2)])
  })
})
