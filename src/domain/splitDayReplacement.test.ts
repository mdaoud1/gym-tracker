import { describe, expect, it } from 'vitest'
import { planSplitDayReplacement } from './index.ts'

const day = [
  { id: 'd1', exerciseId: 'bench', position: 0, targetSets: 5, targetReps: 5 },
  { id: 'd2', exerciseId: 'fly', position: 3, targetSets: 2, targetReps: 15 },
]
const done = (exerciseId: string, targetSets: number | null = null, targetReps: number | null = null) => ({
  exerciseId,
  targetSets,
  targetReps,
})

describe('Replacing a split day with a workout', () => {
  it('adds new exercises with default targets and keeps the rows and targets already there', () => {
    // The workout started with older bench targets: the split day's current ones win.
    expect(planSplitDayReplacement(day, [done('bench', 3, 8), done('fly', 2, 15), done('dip')])).toEqual({
      items: [
        { id: 'd1', exerciseId: 'bench', position: 0, targetSets: 5, targetReps: 5 },
        { id: 'd2', exerciseId: 'fly', position: 1, targetSets: 2, targetReps: 15 },
        { id: null, exerciseId: 'dip', position: 2, targetSets: 3, targetReps: 10 },
      ],
      addedExerciseIds: ['dip'],
      removedIds: [],
      changed: true,
    })
  })

  it('removes exercises missing from the workout', () => {
    const plan = planSplitDayReplacement(day, [done('fly')])
    expect(plan.removedIds).toEqual(['d1'])
    expect(plan.items.map((item) => item.id)).toEqual(['d2'])
    expect(plan.changed).toBe(true)
  })

  it("uses the workout's targets for an exercise since removed from the split day", () => {
    expect(planSplitDayReplacement([], [done('row', 4, 12)]).items).toEqual([
      { id: null, exerciseId: 'row', position: 0, targetSets: 4, targetReps: 12 },
    ])
  })

  it('counts a new order as a change, but not position gaps', () => {
    expect(planSplitDayReplacement(day, [done('fly'), done('bench')]).changed).toBe(true)
    expect(planSplitDayReplacement(day, [done('bench'), done('fly')]).changed).toBe(false)
  })

  it('matches an exercise listed twice one row at a time', () => {
    const plan = planSplitDayReplacement(day, [done('bench'), done('bench')])
    expect(plan.items.map((item) => item.id)).toEqual(['d1', null])
    expect(plan.addedExerciseIds).toEqual(['bench'])
    expect(plan.removedIds).toEqual(['d2'])
  })
})
