import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkoutSession, createWorkoutSessions, isNotSaved, type WorkoutSessionDeps } from './workoutSession.ts'
import type { NewWorkoutSet, Workout, WorkoutRepository, WorkoutWriteResult } from './workoutRepository.ts'
import type { SetInput } from '../domain/index.ts'
import type { TimerState, TimerTotals } from '../domain/index.ts'

const NOW = '2026-05-01T17:10:00.000Z'

function workout(overrides: Partial<Workout> = {}): Workout {
  return {
    id: 'w1',
    splitDayId: null,
    splitDayName: null,
    startedAt: '2026-05-01T17:00:00.000Z',
    endedAt: null,
    timer: {
      phase: 'active',
      phaseStartedAt: '2026-05-01T17:00:00.000Z',
      activeSeconds: 0,
      restSeconds: 0,
    },
    notes: null,
    exercises: [
      {
        id: 'we-bench',
        exerciseId: 'bench',
        exerciseName: 'Bench Press',
        exerciseArchived: false,
        isCompound: true,
        equipment: 'barbell',
        position: 0,
        targetSets: 3,
        targetReps: 5,
        notes: null,
        sets: [],
      },
      {
        id: 'we-fly',
        exerciseId: 'fly',
        exerciseName: 'Cable Fly',
        exerciseArchived: false,
        isCompound: false,
        equipment: 'cable',
        position: 1,
        targetSets: null,
        targetReps: null,
        notes: null,
        sets: [],
      },
    ],
    ...overrides,
  }
}

/**
 * An in-memory repository whose writes stay pending until the test settles them, so a test can see
 * which write is in flight. Only the writes the session uses are implemented.
 */
function fakeRepository() {
  const calls: {
    kind: 'logSet'
    set: NewWorkoutSet
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  // Edits and deletes of logged sets.
  const setCalls: {
    kind: 'updateSet' | 'deleteSet'
    setId: string
    input?: SetInput
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  // Exercise writes (add, remove, reorder, note), in the order the session made them.
  const exerciseCalls: {
    call: ExerciseWriteCall
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  const exerciseWrite = (call: ExerciseWriteCall) =>
    new Promise<WorkoutWriteResult>((resolve) => exerciseCalls.push({ call, settle: resolve }))
  const timerSaves: {
    workoutId: string
    timer: TimerState
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  const finishes: {
    workoutId: string
    endedAt: string
    totals: TimerTotals
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  const noteSaves: {
    workoutId: string
    notes: string | null
    settle: (result: WorkoutWriteResult) => void
  }[] = []
  const discards: { workoutId: string; settle: (result: WorkoutWriteResult) => void }[] = []
  const deletes: { workoutId: string; settle: (result: WorkoutWriteResult) => void }[] = []
  const unused = () => Promise.reject(new Error('not used by the session'))
  const repository: WorkoutRepository = {
    listFinished: unused,
    listFinishedSummaries: unused,
    getInProgress: unused,
    get: unused,
    exerciseHistory: unused,
    start: unused,
    discard: (workoutId) => new Promise((resolve) => discards.push({ workoutId, settle: resolve })),
    deleteFinished: (workoutId) => new Promise((resolve) => deletes.push({ workoutId, settle: resolve })),
    logSet: (set) => new Promise((resolve) => calls.push({ kind: 'logSet', set, settle: resolve })),
    updateSet: (setId, input) =>
      new Promise((resolve) => setCalls.push({ kind: 'updateSet', setId, input, settle: resolve })),
    deleteSet: (setId) => new Promise((resolve) => setCalls.push({ kind: 'deleteSet', setId, settle: resolve })),
    addExercise: (workoutId, exerciseId, id) => exerciseWrite({ kind: 'addExercise', workoutId, exerciseId, id }),
    removeExercise: (workoutExerciseId) => exerciseWrite({ kind: 'removeExercise', workoutExerciseId }),
    reorderExercises: (workoutId, ids) => exerciseWrite({ kind: 'reorderExercises', workoutId, ids }),
    saveTimer: (workoutId, timer) => new Promise((resolve) => timerSaves.push({ workoutId, timer, settle: resolve })),
    finish: (workoutId, endedAt, totals) =>
      new Promise((resolve) => finishes.push({ workoutId, endedAt, totals, settle: resolve })),
    saveNotes: (workoutId, notes) => new Promise((resolve) => noteSaves.push({ workoutId, notes, settle: resolve })),
    saveExerciseNotes: (workoutExerciseId, notes) =>
      exerciseWrite({ kind: 'saveExerciseNotes', workoutExerciseId, notes }),
  }
  return { repository, calls, setCalls, exerciseCalls, timerSaves, finishes, noteSaves, discards, deletes }
}

function fakeDeps(fake: ReturnType<typeof fakeRepository>): WorkoutSessionDeps {
  let id = 0
  return {
    repository: fake.repository,
    now: () => new Date(NOW),
    scheduler: {
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    },
    newId: () => `id-${++id}`,
  }
}

function setup(initial: Workout = workout()) {
  const fake = fakeRepository()
  const session = createWorkoutSession(initial, fakeDeps(fake))
  return {
    session,
    discards: fake.discards,
    deletes: fake.deletes,
    calls: fake.calls,
    setCalls: fake.setCalls,
    exerciseCalls: fake.exerciseCalls,
    timerSaves: fake.timerSaves,
    finishes: fake.finishes,
    noteSaves: fake.noteSaves,
  }
}

type ExerciseWriteCall =
  | { kind: 'addExercise'; workoutId: string; exerciseId: string; id: string }
  | { kind: 'removeExercise'; workoutExerciseId: string }
  | { kind: 'reorderExercises'; workoutId: string; ids: string[] }
  | { kind: 'saveExerciseNotes'; workoutExerciseId: string; notes: string | null }

const SQUAT = { id: 'squat', name: 'Back Squat', isCompound: true, equipment: 'barbell' }

/** Lets queued promise callbacks run. */
async function flush() {
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Workout session: logging sets', () => {
  it('shows a logged set at once, numbered after the sets already there, logged now', () => {
    const { session } = setup()

    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: true,
    })
    session.logSet('we-bench', {
      weightLb: 185,
      reps: 5,
      rpe: 8,
      isWarmup: false,
    })

    expect(session.getState().workout.exercises[0]?.sets).toEqual([
      {
        id: 'id-1',
        setNumber: 1,
        weightLb: 135,
        reps: 5,
        rpe: null,
        isWarmup: true,
        completedAt: NOW,
      },
      {
        id: 'id-2',
        setNumber: 2,
        weightLb: 185,
        reps: 5,
        rpe: 8,
        isWarmup: false,
        completedAt: NOW,
      },
    ])
    expect(session.getState().workout.exercises[1]?.sets).toEqual([])
  })

  it('saves logged sets one at a time, in the order they were logged', async () => {
    const { session, calls } = setup()

    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
    })
    session.logSet('we-fly', {
      weightLb: 30,
      reps: 12,
      rpe: null,
      isWarmup: false,
    })
    session.logSet('we-bench', {
      weightLb: 185,
      reps: 3,
      rpe: 9.5,
      isWarmup: false,
    })
    await flush()

    expect(calls.map((call) => call.set.id)).toEqual(['id-1'])
    expect(calls[0]?.set).toEqual({
      id: 'id-1',
      workoutExerciseId: 'we-bench',
      setNumber: 1,
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
      completedAt: NOW,
    })

    calls[0]?.settle({ ok: true })
    await flush()
    expect(calls.map((call) => call.set.id)).toEqual(['id-1', 'id-2'])

    calls[1]?.settle({ ok: true })
    await flush()
    expect(calls.map((call) => [call.set.id, call.set.workoutExerciseId, call.set.setNumber])).toEqual([
      ['id-1', 'we-bench', 1],
      ['id-2', 'we-fly', 1],
      ['id-3', 'we-bench', 2],
    ])
  })

  it('refuses invalid input without showing or saving anything; 0 lb is valid', async () => {
    const { session, calls } = setup()

    const result = session.logSet('we-bench', {
      weightLb: -5,
      reps: 0,
      rpe: 7.3,
      isWarmup: false,
    })
    const bodyweight = session.logSet('we-bench', {
      weightLb: 0,
      reps: 10,
      rpe: null,
      isWarmup: false,
    })
    await flush()

    expect(result).toEqual({
      ok: false,
      failures: [
        { field: 'weight', reason: 'outOfRange' },
        { field: 'reps', reason: 'outOfRange' },
        { field: 'rpe', reason: 'notHalfStep' },
      ],
    })
    expect(bodyweight).toEqual({ ok: true, setId: 'id-1' })
    expect(session.getState().workout.exercises[0]?.sets.map((set) => set.weightLb)).toEqual([0])
    expect(calls.map((call) => call.set.id)).toEqual(['id-1'])
  })

  it('notifies subscribers of each change until they unsubscribe', async () => {
    const { session, calls } = setup()
    const seen: number[] = []
    const unsubscribe = session.subscribe(() => seen.push(session.getState().workout.exercises[0]?.sets.length ?? -1))

    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
    })
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.at(-1)).toBe(1)

    unsubscribe()
    const before = seen.length
    await flush()
    calls[0]?.settle({ ok: true })
    await flush()
    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
    })
    expect(seen.length).toBe(before)
  })

  it('reports whether writes are pending until the queue is empty', async () => {
    const { session, calls } = setup()
    expect(session.getState().pendingWrites).toBe(0)

    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
    })
    session.logSet('we-bench', {
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
    })
    expect(session.getState().pendingWrites).toBe(2)

    await flush()
    calls[0]?.settle({ ok: true })
    await flush()
    calls[1]?.settle({ ok: true })
    await flush()
    expect(session.getState().pendingWrites).toBe(0)
  })
})

describe('Workout session: editing and deleting sets', () => {
  const LOGGED_AT = '2026-05-01T17:02:00.000Z'

  function withSets(): Workout {
    const base = workout()
    const [bench, fly] = base.exercises
    if (!bench || !fly) throw new Error('fixture')
    return {
      ...base,
      exercises: [
        {
          ...bench,
          sets: [1, 2, 3].map((n) => ({
            id: `s${n}`,
            setNumber: n,
            weightLb: 100 + n * 10,
            reps: 5,
            rpe: null,
            isWarmup: false,
            completedAt: LOGGED_AT,
          })),
        },
        fly,
      ],
    }
  }

  it('shows an edit at once, keeps the set number and logged time, and saves it', async () => {
    const { session, setCalls } = setup(withSets())

    const result = session.editSet('s2', { weightLb: 125, reps: 3, rpe: 9, isWarmup: true })
    await flush()

    expect(result).toEqual({ ok: true })
    expect(session.getState().workout.exercises[0]?.sets[1]).toEqual({
      id: 's2',
      setNumber: 2,
      weightLb: 125,
      reps: 3,
      rpe: 9,
      isWarmup: true,
      completedAt: LOGGED_AT,
    })
    expect(setCalls.map(({ kind, setId, input }) => ({ kind, setId, input }))).toEqual([
      { kind: 'updateSet', setId: 's2', input: { weightLb: 125, reps: 3, rpe: 9, isWarmup: true } },
    ])
  })

  it('refuses an invalid edit with the same validation as logging, changing and saving nothing', async () => {
    const { session, setCalls } = setup(withSets())
    const before = session.getState().workout

    const result = session.editSet('s1', { weightLb: -5, reps: 0, rpe: null, isWarmup: false })
    await flush()

    expect(result).toEqual({
      ok: false,
      failures: [
        { field: 'weight', reason: 'outOfRange' },
        { field: 'reps', reason: 'outOfRange' },
      ],
    })
    expect(session.getState().workout).toBe(before)
    expect(setCalls).toEqual([])
  })

  it('removes a deleted set at once, renumbers the rest 1..n, and saves the delete', async () => {
    const { session, setCalls } = setup(withSets())

    session.deleteSet('s1')
    await flush()

    expect(session.getState().workout.exercises[0]?.sets.map((set) => [set.id, set.setNumber, set.weightLb])).toEqual([
      ['s2', 1, 120],
      ['s3', 2, 130],
    ])
    expect(setCalls.map(({ kind, setId }) => [kind, setId])).toEqual([['deleteSet', 's1']])
  })

  it('numbers a set logged after a delete right after the renumbered sets', () => {
    const { session } = setup(withSets())

    session.deleteSet('s2')
    session.logSet('we-bench', { weightLb: 140, reps: 5, rpe: null, isWarmup: false })

    expect(session.getState().workout.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([
      ['s1', 1],
      ['s3', 2],
      ['id-1', 3],
    ])
  })

  it('saves an edit and a delete of a just-logged set only after its insert has been saved', async () => {
    const { session, calls, setCalls } = setup()
    const logged = session.logSet('we-bench', { weightLb: 135, reps: 5, rpe: null, isWarmup: false })
    if (!logged.ok) throw new Error('log failed')

    session.editSet(logged.setId, { weightLb: 145, reps: 5, rpe: null, isWarmup: false })
    session.deleteSet(logged.setId)
    await flush()

    expect(session.getState().workout.exercises[0]?.sets).toEqual([])
    expect(calls.map((call) => call.set.id)).toEqual([logged.setId])
    expect(setCalls).toEqual([])

    calls[0]?.settle({ ok: true })
    await flush()
    expect(setCalls.map(({ kind, setId }) => [kind, setId])).toEqual([['updateSet', logged.setId]])

    setCalls[0]?.settle({ ok: true })
    await flush()
    expect(setCalls.map(({ kind, setId }) => [kind, setId])).toEqual([
      ['updateSet', logged.setId],
      ['deleteSet', logged.setId],
    ])

    setCalls[1]?.settle({ ok: true })
    await flush()
    expect(session.getState().pendingWrites).toBe(0)
  })

  it('restores the previous values of an edit the server rejects', async () => {
    const { session, setCalls } = setup(withSets())
    const before = session.getState().workout.exercises[0]?.sets

    session.editSet('s2', { weightLb: 125, reps: 3, rpe: 9, isWarmup: true })
    await flush()
    setCalls[0]?.settle({ ok: false, error: 'not-found' })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets).toEqual(before)
    expect(session.getState().rejection).toEqual({ target: { kind: 'set', id: 's2' }, error: 'not-found' })
  })

  it('puts back a deleted set with the old numbering when the server rejects the delete', async () => {
    const { session, setCalls } = setup(withSets())
    const before = session.getState().workout.exercises[0]?.sets

    session.deleteSet('s2')
    await flush()
    setCalls[0]?.settle({ ok: false, error: 'invalid-input' })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets).toEqual(before)
    expect(session.getState().rejection).toEqual({ target: { kind: 'set', id: 's2' }, error: 'invalid-input' })
  })

  it('numbers a set logged behind a rejected delete after the restored set, on screen and on the server', async () => {
    const { session, calls, setCalls } = setup(withSets())
    session.deleteSet('s2')
    session.logSet('we-bench', { weightLb: 140, reps: 5, rpe: null, isWarmup: false })
    await flush()

    setCalls[0]?.settle({ ok: false, error: 'conflict' })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([
      ['s1', 1],
      ['s2', 2],
      ['s3', 3],
      ['id-1', 4],
    ])
    expect(calls.map((call) => [call.set.id, call.set.setNumber])).toEqual([['id-1', 4]])
  })

  it('leaves no gap behind a rejected logged set: the next one takes its number', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.logSet('we-bench', { ...BENCH_SET, reps: 3 })
    await flush()

    calls[0]?.settle({ ok: false, error: 'invalid-input' })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([['id-2', 1]])
    expect(calls.map((call) => [call.set.id, call.set.setNumber])).toEqual([
      ['id-1', 1],
      ['id-2', 1],
    ])
  })

  it('keeps a later edit when an earlier edit of the same set is rejected', async () => {
    const { session, setCalls } = setup(withSets())
    session.editSet('s2', { weightLb: 125, reps: 3, rpe: null, isWarmup: false })
    session.editSet('s2', { weightLb: 135, reps: 2, rpe: null, isWarmup: false })
    await flush()

    setCalls[0]?.settle({ ok: false, error: 'invalid-input' })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets[1]).toMatchObject({ id: 's2', weightLb: 135, reps: 2 })
    expect(setCalls.map(({ kind, input }) => [kind, input?.weightLb])).toEqual([
      ['updateSet', 125],
      ['updateSet', 135],
    ])
  })
})

const BENCH_SET = { weightLb: 185, reps: 5, rpe: null, isWarmup: false }

describe('Workout session: bad signal', () => {
  it('retries a failing write after 1 s, doubling to a 30 s cap', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()

    for (const delay of [1000, 2000, 4000, 8000, 16000, 30000, 30000]) {
      const attempts = calls.length
      calls.at(-1)?.settle({ ok: false, error: 'unknown' })
      await vi.advanceTimersByTimeAsync(delay - 1)
      expect(calls.length).toBe(attempts)
      await vi.advanceTimersByTimeAsync(1)
      expect(calls.length).toBe(attempts + 1)
    }
    expect(new Set(calls.map((call) => call.set.id))).toEqual(new Set(['id-1']))
  })

  it('marks the failing item and those waiting behind it "not saved" after 3 failures, until they save', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.logSet('we-fly', BENCH_SET)
    await flush()
    expect(session.getState()).toMatchObject({ hasUnsaved: false, notSaved: [] })

    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()
    expect(session.getState()).toMatchObject({ hasUnsaved: true, notSaved: [] })

    await vi.advanceTimersByTimeAsync(1000)
    calls[1]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(session.getState().notSaved).toEqual([])
    calls[2]?.settle({ ok: false, error: 'unknown' })
    await flush()
    expect(session.getState().notSaved).toEqual([
      { kind: 'set', id: 'id-1' },
      { kind: 'set', id: 'id-2' },
    ])
    // The later write waits behind the failing one.
    expect(calls.map((call) => call.set.id)).toEqual(['id-1', 'id-1', 'id-1'])

    await vi.advanceTimersByTimeAsync(4000)
    calls[3]?.settle({ ok: true })
    await flush()
    expect(calls.map((call) => call.set.id)).toEqual(['id-1', 'id-1', 'id-1', 'id-1', 'id-2'])
    expect(session.getState()).toMatchObject({ hasUnsaved: false, notSaved: [] })

    calls[4]?.settle({ ok: true })
    await flush()
    expect(session.getState()).toMatchObject({ hasUnsaved: false, notSaved: [], pendingWrites: 0 })
  })

  it('"retry now" retries at once and restarts the backoff at 1 s; the marker stays until it saves', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(1000)
    calls[1]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(2000)
    calls[2]?.settle({ ok: false, error: 'unknown' })
    await flush()
    expect(session.getState().notSaved).toEqual([{ kind: 'set', id: 'id-1' }])

    session.retryNow()
    await flush()
    expect(calls.length).toBe(4)
    // In flight: another "retry now" does nothing.
    session.retryNow()
    await flush()
    expect(calls.length).toBe(4)

    calls[3]?.settle({ ok: false, error: 'unknown' })
    await flush()
    expect(session.getState().notSaved).toEqual([{ kind: 'set', id: 'id-1' }])
    await vi.advanceTimersByTimeAsync(999)
    expect(calls.length).toBe(4)
    await vi.advanceTimersByTimeAsync(1)
    expect(calls.length).toBe(5)

    calls[4]?.settle({ ok: true })
    await flush()
    expect(session.getState()).toMatchObject({ hasUnsaved: false, notSaved: [] })
    // Nothing left to retry, and no stray timer fires a write.
    session.retryNow()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls.length).toBe(5)
  })

  it.each(['invalid-input', 'not-found', 'conflict'] as const)(
    'rolls back a write the server rejects as %s, reports it, and moves on without retrying',
    async (error) => {
      const { session, calls } = setup()
      session.logSet('we-bench', BENCH_SET)
      session.logSet('we-bench', { ...BENCH_SET, reps: 3 })
      await flush()

      calls[0]?.settle({ ok: false, error })
      await flush()
      expect(session.getState().workout.exercises[0]?.sets.map((set) => set.id)).toEqual(['id-2'])
      expect(session.getState()).toMatchObject({
        rejection: { target: { kind: 'set', id: 'id-1' }, error },
        hasUnsaved: false,
        pendingWrites: 1,
      })
      expect(calls.map((call) => call.set.id)).toEqual(['id-1', 'id-2'])

      calls[1]?.settle({ ok: true })
      await vi.advanceTimersByTimeAsync(60_000)
      expect(calls.length).toBe(2)

      session.dismissRejection()
      expect(session.getState().rejection).toBeNull()
    },
  )

  it('keeps retrying while signed out (the session may come back)', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'not-signed-in' })
    await vi.advanceTimersByTimeAsync(1000)
    expect(calls.length).toBe(2)
    expect(session.getState().workout.exercises[0]?.sets).toHaveLength(1)
  })

  it('rolls back an added exercise the server rejects', async () => {
    const { session, exerciseCalls } = setup()
    session.addExercise(SQUAT)
    await flush()
    exerciseCalls[0]?.settle({ ok: false, error: 'not-found' })
    await flush()
    expect(session.getState().workout.exercises.map((item) => item.id)).toEqual(['we-bench', 'we-fly'])
    expect(session.getState().rejection).toEqual({ target: { kind: 'exercise', id: 'id-1' }, error: 'not-found' })
  })

  it('marks any kind of item "not saved", e.g. the timer', async () => {
    const { session, timerSaves } = setup()
    session.toggleTimer()
    await flush()
    timerSaves[0]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(1000)
    timerSaves[1]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(2000)
    timerSaves[2]?.settle({ ok: false, error: 'unknown' })
    await flush()
    expect(session.getState().notSaved).toEqual([{ kind: 'timer' }])
    expect(isNotSaved(session.getState(), { kind: 'timer' })).toBe(true)
    expect(isNotSaved(session.getState(), { kind: 'set', id: 'id-1' })).toBe(false)
  })

  it('retries a write that throws (no network) like one that fails', async () => {
    const fake = fakeRepository()
    let attempts = 0
    fake.repository.logSet = () => {
      attempts += 1
      return attempts === 1 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve({ ok: true })
    }
    const session = createWorkoutSession(workout(), {
      repository: fake.repository,
      now: () => new Date(NOW),
      scheduler: { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: () => {} },
      newId: () => 'id-1',
    })
    session.logSet('we-bench', BENCH_SET)
    await flush()
    expect(session.getState().hasUnsaved).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)
    expect(attempts).toBe(2)
    expect(session.getState()).toMatchObject({ hasUnsaved: false, pendingWrites: 0 })
  })
})

describe('Workout session: workout exercises', () => {
  it('adds an exercise at the end at once, with no target and no sets, then saves it under the same id', async () => {
    const { session, exerciseCalls } = setup()

    const id = session.addExercise(SQUAT)

    expect(id).toBe('id-1')
    expect(session.getState().workout.exercises.map((item) => [item.id, item.position])).toEqual([
      ['we-bench', 0],
      ['we-fly', 1],
      ['id-1', 2],
    ])
    expect(session.getState().workout.exercises[2]).toEqual({
      id: 'id-1',
      exerciseId: 'squat',
      exerciseName: 'Back Squat',
      exerciseArchived: false,
      isCompound: true,
      equipment: 'barbell',
      position: 2,
      targetSets: null,
      targetReps: null,
      notes: null,
      sets: [],
    })
    await flush()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'addExercise', workoutId: 'w1', exerciseId: 'squat', id: 'id-1' },
    ])
  })

  it('removes an exercise with its sets at once; the removal is saved after the writes queued before it', async () => {
    const { session, calls, exerciseCalls } = setup()
    session.logSet('we-bench', { weightLb: 135, reps: 5, rpe: null, isWarmup: false })
    const added = session.addExercise(SQUAT)

    session.removeExercise(added)
    session.removeExercise('we-bench')

    expect(session.getState().workout.exercises.map((item) => item.id)).toEqual(['we-fly'])
    await flush()
    expect(exerciseCalls).toEqual([])
    calls[0]?.settle({ ok: true })
    await flush()
    exerciseCalls[0]?.settle({ ok: true })
    await flush()
    exerciseCalls[1]?.settle({ ok: true })
    await flush()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'addExercise', workoutId: 'w1', exerciseId: 'squat', id: added },
      { kind: 'removeExercise', workoutExerciseId: added },
      { kind: 'removeExercise', workoutExerciseId: 'we-bench' },
    ])
  })

  it('moves an exercise up or down at once, renumbering positions 0..n−1, and saves the full new order', async () => {
    const { session, exerciseCalls } = setup()
    const added = session.addExercise(SQUAT)

    expect(session.moveExercise(added, -1)).toBe(true)
    expect(session.moveExercise('we-bench', 1)).toBe(true)

    expect(session.getState().workout.exercises.map((item) => [item.id, item.position])).toEqual([
      [added, 0],
      ['we-bench', 1],
      ['we-fly', 2],
    ])
    await flush()
    exerciseCalls[0]?.settle({ ok: true })
    await flush()
    exerciseCalls[1]?.settle({ ok: true })
    await flush()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'addExercise', workoutId: 'w1', exerciseId: 'squat', id: added },
      { kind: 'reorderExercises', workoutId: 'w1', ids: ['we-bench', added, 'we-fly'] },
      { kind: 'reorderExercises', workoutId: 'w1', ids: [added, 'we-bench', 'we-fly'] },
    ])
  })

  it('moves an exercise several places at once (a drag) and saves the full new order once', async () => {
    const { session, exerciseCalls } = setup()
    const added = session.addExercise(SQUAT)

    expect(session.moveExercise(added, -2)).toBe(true)

    expect(session.getState().workout.exercises.map((item) => [item.id, item.position])).toEqual([
      [added, 0],
      ['we-bench', 1],
      ['we-fly', 2],
    ])
    await flush()
    exerciseCalls[0]?.settle({ ok: true })
    await flush()
    exerciseCalls[1]?.settle({ ok: true })
    await flush()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'addExercise', workoutId: 'w1', exerciseId: 'squat', id: added },
      { kind: 'reorderExercises', workoutId: 'w1', ids: [added, 'we-bench', 'we-fly'] },
    ])
  })

  it('puts a removed exercise back, with its sets, where it was when the server rejects the removal', async () => {
    const { session, exerciseCalls } = setup()
    const before = session.getState().workout.exercises

    session.removeExercise('we-bench')
    await flush()
    exerciseCalls[0]?.settle({ ok: false, error: 'conflict' })
    await flush()

    expect(session.getState().workout.exercises).toEqual(before)
    expect(session.getState().rejection).toEqual({ target: { kind: 'exercise', id: 'we-bench' }, error: 'conflict' })
  })

  it('restores the order when the server rejects a move', async () => {
    const { session, exerciseCalls } = setup()
    const before = session.getState().workout.exercises

    session.moveExercise('we-fly', -1)
    await flush()
    exerciseCalls[0]?.settle({ ok: false, error: 'invalid-input' })
    await flush()

    expect(session.getState().workout.exercises).toEqual(before)
  })

  it('saves a move queued behind a rejected add with only the exercises the server has', async () => {
    const { session, exerciseCalls } = setup()
    const added = session.addExercise(SQUAT)
    session.moveExercise('we-bench', 1)
    await flush()

    exerciseCalls[0]?.settle({ ok: false, error: 'not-found' })
    await flush()

    expect(session.getState().workout.exercises.map((item) => [item.id, item.position])).toEqual([
      ['we-fly', 0],
      ['we-bench', 1],
    ])
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'addExercise', workoutId: 'w1', exerciseId: 'squat', id: added },
      { kind: 'reorderExercises', workoutId: 'w1', ids: ['we-fly', 'we-bench'] },
    ])
  })

  it("doesn't move the first exercise up or the last one down, and saves nothing", async () => {
    const { session, exerciseCalls } = setup()
    const before = session.getState()

    expect(session.moveExercise('we-bench', -1)).toBe(false)
    expect(session.moveExercise('we-fly', 1)).toBe(false)

    expect(session.getState()).toBe(before)
    await flush()
    expect(exerciseCalls).toEqual([])
  })
})

describe('Workout session: Rest/Active timer', () => {
  it('flips the phase at once: the open phase closes into its total and the new one starts now', () => {
    const { session } = setup()

    session.toggleTimer()

    // Active since 17:00, toggled at 17:10.
    expect(session.getState().workout.timer).toEqual({
      phase: 'rest',
      phaseStartedAt: NOW,
      activeSeconds: 600,
      restSeconds: 0,
    })
  })

  it('saves each toggle through the queue, after the writes made before it', async () => {
    const { session, calls, timerSaves } = setup()

    session.logSet('we-bench', { weightLb: 135, reps: 5, rpe: null, isWarmup: false })
    session.toggleTimer()
    await flush()
    expect(timerSaves).toEqual([])
    expect(session.getState().pendingWrites).toBe(2)

    calls[0]?.settle({ ok: true })
    await flush()
    expect(timerSaves.map(({ workoutId, timer }) => ({ workoutId, timer }))).toEqual([
      {
        workoutId: 'w1',
        timer: { phase: 'rest', phaseStartedAt: NOW, activeSeconds: 600, restSeconds: 0 },
      },
    ])

    timerSaves[0]?.settle({ ok: true })
    await flush()
    expect(session.getState().pendingWrites).toBe(0)
  })
})

describe('Workout session: finishing', () => {
  it('waits for queued writes, then closes the open phase and saves the end time and final totals', async () => {
    const { session, calls, finishes } = setup()
    session.logSet('we-bench', BENCH_SET)

    const result = session.finish()
    await flush()
    expect(finishes).toEqual([])

    calls[0]?.settle({ ok: true })
    await flush()
    expect(finishes.map(({ workoutId, endedAt, totals }) => ({ workoutId, endedAt, totals }))).toEqual([
      { workoutId: 'w1', endedAt: NOW, totals: { activeSeconds: 600, restSeconds: 0 } },
    ])
    expect(session.getState().workout.endedAt).toBeNull()

    finishes[0]?.settle({ ok: true })
    expect(await result).toEqual({ ok: true })
    expect(session.getState().workout).toMatchObject({
      endedAt: NOW,
      timer: { activeSeconds: 600, restSeconds: 0 },
    })
  })

  it('retries a failing write at once and refuses to finish while it keeps failing', async () => {
    const { session, calls, finishes } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()

    const result = session.finish()
    await flush()
    expect(calls).toHaveLength(2)
    calls[1]?.settle({ ok: false, error: 'unknown' })

    expect(await result).toEqual({ ok: false, reason: 'unsaved' })
    expect(finishes).toEqual([])
    expect(session.getState().workout.endedAt).toBeNull()
    expect(session.getState().pendingWrites).toBe(1)
  })

  it('finishes once a retried write saves during the drain', async () => {
    const { session, calls, finishes } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()

    const result = session.finish()
    await flush()
    calls[1]?.settle({ ok: true })
    await flush()
    finishes[0]?.settle({ ok: true })

    expect(await result).toEqual({ ok: true })
  })

  it('stays in progress when the finish write fails or is refused', async () => {
    const { session, finishes } = setup()

    const failed = session.finish()
    await flush()
    finishes[0]?.settle({ ok: false, error: 'unknown' })
    expect(await failed).toEqual({ ok: false, reason: 'unsaved' })

    const rejected = session.finish()
    await flush()
    finishes[1]?.settle({ ok: false, error: 'not-found' })
    expect(await rejected).toEqual({ ok: false, reason: 'rejected' })
    expect(session.getState().workout.endedAt).toBeNull()
  })
})

describe('Workout session: notes', () => {
  it('shows notes at once and saves them through the queue, after the writes made before', async () => {
    const { session, calls, noteSaves } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.saveNotes('Shoulder felt tight')
    expect(session.getState().workout.notes).toBe('Shoulder felt tight')
    await flush()
    expect(noteSaves).toEqual([])

    calls[0]?.settle({ ok: true })
    await flush()
    expect(noteSaves.map(({ workoutId, notes }) => ({ workoutId, notes }))).toEqual([
      { workoutId: 'w1', notes: 'Shoulder felt tight' },
    ])
  })

  it('saves blank notes as none, and skips a save when nothing changed', async () => {
    const { session, noteSaves } = setup(workout({ notes: 'Old' }))

    session.saveNotes('  ')
    session.saveNotes('')
    await flush()

    expect(session.getState().workout.notes).toBeNull()
    expect(noteSaves.map((save) => save.notes)).toEqual([null])
  })

  it('marks notes "not saved" after 3 failures', async () => {
    const { session, noteSaves } = setup()
    session.saveNotes('Felt strong')
    await flush()
    noteSaves[0]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(1000)
    noteSaves[1]?.settle({ ok: false, error: 'unknown' })
    await vi.advanceTimersByTimeAsync(2000)
    noteSaves[2]?.settle({ ok: false, error: 'unknown' })
    await flush()

    expect(isNotSaved(session.getState(), { kind: 'notes' })).toBe(true)
  })
})

describe('Workout session: exercise notes', () => {
  it("shows an exercise's note at once and saves it through the queue, after the writes made before", async () => {
    const { session, calls, exerciseCalls } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.saveExerciseNotes('we-bench', 'Wide grip')

    expect(session.getState().workout.exercises.map((item) => item.notes)).toEqual(['Wide grip', null])
    await flush()
    expect(exerciseCalls).toEqual([])
    calls[0]?.settle({ ok: true })
    await flush()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'saveExerciseNotes', workoutExerciseId: 'we-bench', notes: 'Wide grip' },
    ])
  })

  it('saves a blank note as none, and skips a save when nothing changed', async () => {
    const { session, exerciseCalls } = setup()
    session.saveExerciseNotes('we-fly', '  ')
    session.saveExerciseNotes('we-bench', 'Slow')
    session.saveExerciseNotes('we-bench', 'Slow')
    session.saveExerciseNotes('we-bench', '')
    await flush()
    exerciseCalls[0]?.settle({ ok: true })
    await flush()

    expect(session.getState().workout.exercises[0]?.notes).toBeNull()
    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'saveExerciseNotes', workoutExerciseId: 'we-bench', notes: 'Slow' },
      { kind: 'saveExerciseNotes', workoutExerciseId: 'we-bench', notes: null },
    ])
  })

  it('skips the save when the exercise was removed before it was saved', async () => {
    const { session, calls, exerciseCalls } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.saveExerciseNotes('we-fly', 'Too heavy')
    session.removeExercise('we-fly')
    await flush()
    calls[0]?.settle({ ok: true })
    await flush()
    exerciseCalls[0]?.settle({ ok: true })
    await flush()

    expect(exerciseCalls.map((entry) => entry.call)).toEqual([
      { kind: 'saveExerciseNotes', workoutExerciseId: 'we-fly', notes: 'Too heavy' },
      { kind: 'removeExercise', workoutExerciseId: 'we-fly' },
    ])
  })
})

describe('Workout session: a finished workout', () => {
  it("logs a new set at the workout's end, not now, and saves it that way", async () => {
    const endedAt = '2026-04-20T18:45:00.000Z'
    const { session, calls } = setup(workout({ endedAt }))

    session.logSet('we-bench', { weightLb: 185, reps: 5, rpe: null, isWarmup: false })
    await flush()

    expect(session.getState().workout.exercises[0]?.sets[0]?.completedAt).toBe(endedAt)
    expect(calls[0]?.set.completedAt).toBe(endedAt)
  })
})

describe('Workout session: discarding', () => {
  it('drops pending writes, stops retrying them, and deletes the workout', async () => {
    const { session, calls, discards } = setup()
    session.logSet('we-bench', BENCH_SET)
    session.toggleTimer()
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()

    const result = session.discard()
    await flush()
    expect(discards.map((entry) => entry.workoutId)).toEqual(['w1'])
    expect(session.getState().pendingWrites).toBe(0)
    discards[0]?.settle({ ok: true })

    expect(await result).toEqual({ ok: true })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reports a failed discard; the workout then shows only what was saved', async () => {
    const { session, calls, discards } = setup()
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()

    const result = session.discard()
    await flush()
    discards[0]?.settle({ ok: false, error: 'unknown' })

    expect(await result).toEqual({ ok: false, error: 'unknown' })
    expect(session.getState().workout.exercises[0]?.sets).toEqual([])
    expect(session.getState()).toMatchObject({ pendingWrites: 0, hasUnsaved: false })
  })
})

describe('Workout session: warm-ups go before the working sets', () => {
  const WARMUP = { weightLb: 95, reps: 8, rpe: null, isWarmup: true }

  it('a warm-up logged after working sets goes before them, and the working sets move down', async () => {
    const { session, calls } = setup()
    session.logSet('we-bench', BENCH_SET)
    const warmup = session.logSet('we-bench', WARMUP)

    const sets = session.getState().workout.exercises[0]?.sets ?? []
    expect(sets.map((set) => [set.isWarmup ? 'warm-up' : 'working', set.setNumber])).toEqual([
      ['warm-up', 1],
      ['working', 2],
    ])
    await flush()
    calls[0]?.settle({ ok: true })
    await flush()
    expect(calls[1]?.set).toMatchObject({ id: warmup.ok ? warmup.setId : '', setNumber: 1, isWarmup: true })
  })

  it('a second warm-up goes after the first and before the working sets', () => {
    const { session } = setup()
    session.logSet('we-bench', WARMUP)
    session.logSet('we-bench', BENCH_SET)
    session.logSet('we-bench', { ...WARMUP, weightLb: 135 })

    const sets = session.getState().workout.exercises[0]?.sets ?? []
    expect(sets.map((set) => [set.weightLb, set.setNumber])).toEqual([
      [95, 1],
      [135, 2],
      [185, 3],
    ])
  })
})

describe('Workout session: deleting a finished workout', () => {
  it('drops pending writes and deletes the finished workout (not a discard)', async () => {
    const { session, calls, discards, deletes } = setup(workout({ endedAt: '2026-05-01T18:00:00.000Z' }))
    session.logSet('we-bench', BENCH_SET)
    await flush()
    calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()

    const result = session.discard()
    await flush()
    expect(deletes.map((entry) => entry.workoutId)).toEqual(['w1'])
    expect(discards).toEqual([])
    expect(session.getState().pendingWrites).toBe(0)
    deletes[0]?.settle({ ok: true })

    expect(await result).toEqual({ ok: true })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(calls).toHaveLength(1)
  })
})

describe('Open workout sessions', () => {
  it('reopening a workout whose writes are still saving gets that same session, so set numbers continue', async () => {
    const fake = fakeRepository()
    const sessions = createWorkoutSessions(fakeDeps(fake))
    const first = sessions.open(workout())
    first.logSet('we-bench', BENCH_SET)
    await flush()
    fake.calls[0]?.settle({ ok: false, error: 'unknown' })
    sessions.close(first)

    // Reloaded from the server, which doesn't have the set yet.
    const reopened = sessions.open(workout())
    reopened.logSet('we-bench', BENCH_SET)

    expect(reopened).toBe(first)
    expect(reopened.getState().workout.exercises[0]?.sets.map((set) => set.setNumber)).toEqual([1, 2])
  })

  it('a closed session keeps saving its writes, then stops: no timers left, and reopening starts fresh', async () => {
    const fake = fakeRepository()
    const sessions = createWorkoutSessions(fakeDeps(fake))
    const first = sessions.open(workout())
    first.logSet('we-bench', BENCH_SET)
    await flush()
    fake.calls[0]?.settle({ ok: false, error: 'unknown' })
    await flush()
    sessions.close(first)

    await vi.advanceTimersByTimeAsync(1000)
    fake.calls[1]?.settle({ ok: true })
    await flush()
    expect(vi.getTimerCount()).toBe(0)

    const reloaded = workout({ notes: 'from the server' })
    const reopened = sessions.open(reloaded)
    expect(reopened).not.toBe(first)
    expect(reopened.getState().workout).toBe(reloaded)
  })

  it('a session closed with nothing to save is not reused', () => {
    const fake = fakeRepository()
    const sessions = createWorkoutSessions(fakeDeps(fake))
    const first = sessions.open(workout())
    sessions.close(first)

    expect(sessions.open(workout())).not.toBe(first)
  })
})
