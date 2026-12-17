import { describe, expect, it } from 'vitest'
import { heaviestEver, historyWithViewedWorkout, type ViewedWorkout } from './index.ts'
import { workout } from './testing/builders.ts'

const viewedLive: ViewedWorkout = {
  id: 'viewed',
  startedAt: '2026-06-01T10:00:00.000Z',
  endedAt: null,
  exercises: [
    {
      id: 'we-bench',
      exerciseId: 'bench',
      position: 0,
      notes: null,
      sets: [
        {
          id: 'live-1',
          setNumber: 1,
          weightLb: 225,
          reps: 3,
          rpe: 9,
          isWarmup: false,
          completedAt: '2026-06-01T10:05:00.000Z',
        },
      ],
    },
    {
      id: 'we-row',
      exerciseId: 'row',
      position: 1,
      notes: null,
      sets: [
        {
          id: 'row-1',
          setNumber: 1,
          weightLb: 500,
          reps: 1,
          rpe: null,
          isWarmup: false,
          completedAt: '2026-06-01T10:10:00.000Z',
        },
      ],
    },
  ],
}

describe('History with the viewed workout', () => {
  it("adds the viewed workout's sets of the exercise, with their workout context", () => {
    const earlier = workout({ id: 'earlier', startedAt: '2026-05-01T10:00:00.000Z' })
    const earlierSet = earlier.set({ weightLb: 200 })

    expect(historyWithViewedWorkout([earlierSet], viewedLive, 'bench')).toEqual([
      earlierSet,
      {
        id: 'live-1',
        workoutId: 'viewed',
        workoutStartedAt: '2026-06-01T10:00:00.000Z',
        workoutEndedAt: null,
        workoutExerciseId: 'we-bench',
        workoutExercisePosition: 0,
        workoutExerciseNotes: null,
        setNumber: 1,
        weightLb: 225,
        reps: 3,
        rpe: 9,
        isWarmup: false,
        completedAt: '2026-06-01T10:05:00.000Z',
      },
    ])
  })

  it("replaces the viewed workout's loaded sets, so deleted and edited sets no longer count", () => {
    const viewed = workout({ id: 'viewed', startedAt: '2026-06-01T10:00:00.000Z', endedAt: null })
    const staleDeleted = viewed.set({ id: 'gone', weightLb: 400 })

    const merged = historyWithViewedWorkout([staleDeleted], viewedLive, 'bench')

    expect(merged.map((set) => set.id)).toEqual(['live-1'])
    expect(heaviestEver(merged)?.weightLb).toBe(225)
  })

  it('takes the sets of every workout exercise of that exercise, and none of other exercises', () => {
    const twice: ViewedWorkout = {
      ...viewedLive,
      exercises: [...viewedLive.exercises, { ...viewedLive.exercises[0]!, id: 'we-bench-2', position: 2 }],
    }

    const merged = historyWithViewedWorkout([], twice, 'bench')

    expect(merged.map((set) => [set.workoutExerciseId, set.workoutExercisePosition])).toEqual([
      ['we-bench', 0],
      ['we-bench-2', 2],
    ])
  })
})
