import { describe, expect, it } from 'vitest'
import { DEFAULT_SPLIT_TARGETS, stepTarget, validateSplitTargets } from './index.ts'

describe('Split day exercise targets', () => {
  it('defaults to 3 sets × 10 reps', () => {
    expect(DEFAULT_SPLIT_TARGETS).toEqual({ targetSets: 3, targetReps: 10 })
  })

  it.each([
    [1, 1],
    [3, 10],
    [99, 99],
  ])('accepts %i sets × %i reps', (targetSets, targetReps) => {
    expect(validateSplitTargets({ targetSets, targetReps })).toEqual({ ok: true })
  })

  it.each([0, -1, 100])('rejects %i target sets as out of range', (targetSets) => {
    expect(validateSplitTargets({ targetSets, targetReps: 10 })).toEqual({
      ok: false,
      failures: [{ field: 'targetSets', reason: 'outOfRange' }],
    })
  })

  it.each([2.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects %f target reps as not a whole number', (targetReps) => {
    expect(validateSplitTargets({ targetSets: 3, targetReps })).toEqual({
      ok: false,
      failures: [{ field: 'targetReps', reason: 'notWholeNumber' }],
    })
  })

  it('reports a failure for each bad field', () => {
    expect(validateSplitTargets({ targetSets: 0, targetReps: 1.5 })).toEqual({
      ok: false,
      failures: [
        { field: 'targetSets', reason: 'outOfRange' },
        { field: 'targetReps', reason: 'notWholeNumber' },
      ],
    })
  })

  it('steps a target by one in either direction', () => {
    expect([stepTarget(3, 'up'), stepTarget(3, 'down')]).toEqual([4, 2])
  })

  it('never steps a target below 1 or above 99', () => {
    expect([stepTarget(1, 'down'), stepTarget(99, 'up')]).toEqual([1, 99])
  })
})
