import { describe, expect, it } from 'vitest'
import { progressSeries, topSet } from './index.ts'
import { workout } from './testing/builders.ts'

describe('Top set', () => {
  const w = workout({ id: 'w', startedAt: '2026-03-01T10:00:00.000Z' })

  it("is the workout's heaviest working set with its reps and completed-at", () => {
    const history = [
      w.set({ setNumber: 1, weightLb: 185, reps: 8 }),
      w.set({ setNumber: 2, weightLb: 225, reps: 3 }),
      w.set({ setNumber: 3, weightLb: 205, reps: 5 }),
    ]

    expect(topSet(history, 'w')).toEqual({
      weightLb: 225,
      reps: 3,
      completedAt: '2026-03-01T10:02:00.000Z',
    })
  })

  it('only considers sets from the given workout', () => {
    const other = workout({ id: 'other', startedAt: '2026-04-01T10:00:00.000Z' })
    const history = [w.set({ weightLb: 185 }), other.set({ weightLb: 315 })]

    expect(topSet(history, 'w')?.weightLb).toBe(185)
  })

  it('breaks a weight tie in favour of more reps', () => {
    const history = [
      w.set({ setNumber: 1, weightLb: 225, reps: 3 }),
      w.set({ setNumber: 2, weightLb: 225, reps: 5 }),
    ]

    expect(topSet(history, 'w')).toEqual({
      weightLb: 225,
      reps: 5,
      completedAt: '2026-03-01T10:02:00.000Z',
    })
  })

  it('breaks a weight and reps tie in favour of the earlier set', () => {
    const history = [
      w.set({ setNumber: 2, weightLb: 225, reps: 5 }),
      w.set({ setNumber: 1, weightLb: 225, reps: 5 }),
    ]

    expect(topSet(history, 'w')?.completedAt).toBe('2026-03-01T10:01:00.000Z')
  })

  it('is never a warm-up, even one heavier than every working set', () => {
    const history = [
      w.set({ setNumber: 1, weightLb: 315, reps: 1, isWarmup: true }),
      w.set({ setNumber: 2, weightLb: 225, reps: 5 }),
    ]

    expect(topSet(history, 'w')?.weightLb).toBe(225)
  })

  it('is nothing when the workout has only warm-ups for the exercise', () => {
    expect(topSet([w.set({ isWarmup: true })], 'w')).toBeNull()
  })
})

describe('Progress series', () => {
  it('is empty when the exercise has no history', () => {
    expect(progressSeries([])).toEqual([])
  })

  it("has one point per finished workout at its top set, ordered by workout start", () => {
    const march = workout({ id: 'march', startedAt: '2026-03-01T10:00:00.000Z' })
    const feb = workout({ id: 'feb', startedAt: '2026-02-01T10:00:00.000Z' })
    const history = [
      march.set({ setNumber: 1, weightLb: 225, reps: 5 }),
      march.set({ setNumber: 2, weightLb: 235, reps: 3 }),
      feb.set({ setNumber: 1, weightLb: 215, reps: 5 }),
    ]

    expect(progressSeries(history)).toEqual([
      { workoutId: 'feb', workoutStartedAt: '2026-02-01T10:00:00.000Z', weightLb: 215, reps: 5 },
      { workoutId: 'march', workoutStartedAt: '2026-03-01T10:00:00.000Z', weightLb: 235, reps: 3 },
    ])
  })

  it('leaves out a workout with only warm-ups for the exercise', () => {
    const real = workout({ id: 'real', startedAt: '2026-02-01T10:00:00.000Z' })
    const warmupsOnly = workout({ id: 'warmups', startedAt: '2026-03-01T10:00:00.000Z' })
    const history = [real.set(), warmupsOnly.set({ isWarmup: true })]

    expect(progressSeries(history).map((point) => point.workoutId)).toEqual(['real'])
  })

  it('leaves out the in-progress workout', () => {
    const finished = workout({ id: 'finished', startedAt: '2026-02-01T10:00:00.000Z' })
    const live = workout({ id: 'live', startedAt: '2026-03-01T10:00:00.000Z', endedAt: null })
    const history = [finished.set(), live.set({ weightLb: 300 })]

    expect(progressSeries(history).map((point) => point.workoutId)).toEqual(['finished'])
  })

  it('gives one point when the exercise was added twice to one workout', () => {
    const w = workout({ id: 'w', startedAt: '2026-03-01T10:00:00.000Z' })
    const history = [
      w.set({ workoutExerciseId: 'we-a', workoutExercisePosition: 0, setNumber: 1, weightLb: 205 }),
      w.set({ workoutExerciseId: 'we-b', workoutExercisePosition: 2, setNumber: 1, weightLb: 225 }),
    ]

    expect(progressSeries(history)).toEqual([
      { workoutId: 'w', workoutStartedAt: '2026-03-01T10:00:00.000Z', weightLb: 225, reps: 5 },
    ])
  })
})
