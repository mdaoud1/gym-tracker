import { describe, expect, it } from 'vitest'
import { heaviestEver, lastTime } from './index.ts'
import { historySet, workout, workoutRef } from './testing/builders.ts'

describe('Last time', () => {
  it('is nothing when the exercise has no history', () => {
    expect(lastTime([], workoutRef())).toBeNull()
  })

  it('shows the sets and start of the most recent earlier finished workout with the exercise', () => {
    const older = workout({ id: 'older', startedAt: '2026-03-01T10:00:00.000Z' })
    const newer = workout({ id: 'newer', startedAt: '2026-04-01T10:00:00.000Z' })
    const newerSets = [newer.set({ setNumber: 1 }), newer.set({ setNumber: 2 })]
    const history = [older.set({ setNumber: 1 }), ...newerSets]

    expect(lastTime(history, workoutRef())).toEqual({
      workoutStartedAt: '2026-04-01T10:00:00.000Z',
      sets: newerSets,
      notes: [],
    })
  })

  it('skips the in-progress workout', () => {
    const finished = workout({ id: 'finished', startedAt: '2026-03-01T10:00:00.000Z' })
    const inProgress = workout({ id: 'live', startedAt: '2026-04-01T10:00:00.000Z', endedAt: null })
    const history = [finished.set(), inProgress.set()]

    expect(lastTime(history, workoutRef())?.workoutStartedAt).toBe('2026-03-01T10:00:00.000Z')
  })

  it('skips the viewed workout itself and workouts that started after it', () => {
    const before = workout({ id: 'before', startedAt: '2026-03-01T10:00:00.000Z' })
    const viewed = workout({ id: 'viewed', startedAt: '2026-04-01T10:00:00.000Z' })
    const after = workout({ id: 'after', startedAt: '2026-05-01T10:00:00.000Z' })
    const history = [before.set(), viewed.set(), after.set()]

    expect(lastTime(history, viewed.ref)?.workoutStartedAt).toBe('2026-03-01T10:00:00.000Z')
  })

  it('is nothing when every finished workout with the exercise is the viewed one or later', () => {
    const viewed = workout({ id: 'viewed', startedAt: '2026-04-01T10:00:00.000Z' })
    const after = workout({ id: 'after', startedAt: '2026-05-01T10:00:00.000Z' })

    expect(lastTime([viewed.set(), after.set()], viewed.ref)).toBeNull()
  })

  it('skips a later workout where the exercise was added but no sets were logged', () => {
    // A set row exists only once logged, so a workout exercise with no sets contributes no
    // history: the later workout is simply absent and the older one shows.
    const older = workout({ id: 'older', startedAt: '2026-03-01T10:00:00.000Z' })

    expect(lastTime([older.set()], workoutRef())?.workoutStartedAt).toBe('2026-03-01T10:00:00.000Z')
  })

  it('counts a workout with only warm-up sets and keeps them flagged', () => {
    const older = workout({ id: 'older', startedAt: '2026-03-01T10:00:00.000Z' })
    const warmupsOnly = workout({ id: 'warmups', startedAt: '2026-04-01T10:00:00.000Z' })
    const warmup = warmupsOnly.set({ isWarmup: true, weightLb: 45 })

    expect(lastTime([older.set(), warmup], workoutRef())).toEqual({
      workoutStartedAt: '2026-04-01T10:00:00.000Z',
      sets: [warmup],
      notes: [],
    })
  })

  it('orders sets by exercise position then set number when the exercise was added twice', () => {
    const w = workout({ id: 'w', startedAt: '2026-03-01T10:00:00.000Z' })
    const firstEntry1 = w.set({ workoutExerciseId: 'we-a', workoutExercisePosition: 0, setNumber: 1 })
    const firstEntry2 = w.set({ workoutExerciseId: 'we-a', workoutExercisePosition: 0, setNumber: 2 })
    const secondEntry1 = w.set({ workoutExerciseId: 'we-b', workoutExercisePosition: 3, setNumber: 1 })
    const secondEntry2 = w.set({ workoutExerciseId: 'we-b', workoutExercisePosition: 3, setNumber: 2 })
    const shuffled = [secondEntry2, firstEntry2, secondEntry1, firstEntry1]

    expect(lastTime(shuffled, workoutRef())?.sets).toEqual([
      firstEntry1,
      firstEntry2,
      secondEntry1,
      secondEntry2,
    ])
  })

  it('breaks a same-start tie by workout id (the later id wins), whatever the input order', () => {
    const startedAt = '2026-03-01T10:00:00.000Z'
    const a = workout({ id: 'a', startedAt }).set()
    const b = workout({ id: 'b', startedAt }).set()

    expect(lastTime([a, b], workoutRef())?.sets).toEqual([b])
    expect(lastTime([b, a], workoutRef())?.sets).toEqual([b])
  })

  it("carries that workout's notes on the exercise, by position, once per entry, blanks left out", () => {
    const older = workout({ id: 'older', startedAt: '2026-02-01T10:00:00.000Z' })
    const w = workout({ id: 'w', startedAt: '2026-03-01T10:00:00.000Z' })
    const history = [
      older.set({ workoutExerciseNotes: 'Old note' }),
      w.set({ workoutExerciseId: 'we-b', workoutExercisePosition: 3, setNumber: 1, workoutExerciseNotes: 'Second entry' }),
      w.set({ workoutExerciseId: 'we-a', workoutExercisePosition: 0, setNumber: 1, workoutExerciseNotes: ' Wide grip ' }),
      w.set({ workoutExerciseId: 'we-a', workoutExercisePosition: 0, setNumber: 2, workoutExerciseNotes: ' Wide grip ' }),
      w.set({ workoutExerciseId: 'we-c', workoutExercisePosition: 5, setNumber: 1, workoutExerciseNotes: '  ' }),
    ]

    expect(lastTime(history, workoutRef())?.notes).toEqual(['Wide grip', 'Second entry'])
  })

  it('has no notes when that workout wrote none', () => {
    const w = workout({ id: 'w', startedAt: '2026-03-01T10:00:00.000Z' })
    expect(lastTime([w.set()], workoutRef())?.notes).toEqual([])
  })
})

describe('Heaviest ever', () => {
  it('is nothing when the exercise has no history', () => {
    expect(heaviestEver([])).toBeNull()
  })

  it('is the heaviest working set with its reps and completed-at', () => {
    const history = [
      historySet({ weightLb: 185, reps: 5, completedAt: '2026-02-01T10:05:00.000Z' }),
      historySet({ weightLb: 225, reps: 3, completedAt: '2026-03-01T10:05:00.000Z' }),
      historySet({ weightLb: 205, reps: 8, completedAt: '2026-04-01T10:05:00.000Z' }),
    ]

    expect(heaviestEver(history)).toEqual({
      weightLb: 225,
      reps: 3,
      completedAt: '2026-03-01T10:05:00.000Z',
    })
  })

  it('ignores warm-up sets, even one heavier than every working set', () => {
    const history = [
      historySet({ weightLb: 315, reps: 1, isWarmup: true }),
      historySet({ weightLb: 225, reps: 5, completedAt: '2026-03-01T10:05:00.000Z' }),
    ]

    expect(heaviestEver(history)).toEqual({
      weightLb: 225,
      reps: 5,
      completedAt: '2026-03-01T10:05:00.000Z',
    })
  })

  it('breaks a weight tie in favour of more reps', () => {
    const history = [
      historySet({ weightLb: 225, reps: 3, completedAt: '2026-02-01T10:05:00.000Z' }),
      historySet({ weightLb: 225, reps: 5, completedAt: '2026-03-01T10:05:00.000Z' }),
    ]

    expect(heaviestEver(history)).toEqual({
      weightLb: 225,
      reps: 5,
      completedAt: '2026-03-01T10:05:00.000Z',
    })
  })

  it('breaks a weight and reps tie in favour of the earlier set', () => {
    const history = [
      historySet({ weightLb: 225, reps: 5, completedAt: '2026-03-01T10:05:00.000Z' }),
      historySet({ weightLb: 225, reps: 5, completedAt: '2026-02-01T10:05:00.000Z' }),
    ]

    expect(heaviestEver(history)?.completedAt).toBe('2026-02-01T10:05:00.000Z')
  })

  it('counts sets from the in-progress workout', () => {
    const finished = workout({ id: 'finished', startedAt: '2026-03-01T10:00:00.000Z' })
    const live = workout({ id: 'live', startedAt: '2026-04-01T10:00:00.000Z', endedAt: null })
    const history = [
      finished.set({ weightLb: 225, reps: 5 }),
      live.set({ weightLb: 230, reps: 2, completedAt: '2026-04-01T10:20:00.000Z' }),
    ]

    expect(heaviestEver(history)).toEqual({
      weightLb: 230,
      reps: 2,
      completedAt: '2026-04-01T10:20:00.000Z',
    })
  })

  it('is nothing when every set is a warm-up', () => {
    expect(heaviestEver([historySet({ isWarmup: true })])).toBeNull()
  })
})
