import { describe, expect, it } from 'vitest'
import { newSetCompletedAt, nextSetNumber, renumberSets } from './index.ts'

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
