// The open workout's session: framework-free, used by the UI through `useWorkoutSession`.
//
// Interface
// - `getState()` returns an immutable snapshot (`WorkoutSessionState`); a new object after every change,
//   so it plugs straight into React's `useSyncExternalStore`. `subscribe(listener)` is called after each
//   change and returns an unsubscribe function.
// - Operations (`logSet`, `editSet`, `deleteSet`, …) validate, apply the change to the snapshot at once (optimistic), then enqueue
//   the matching repository write. They never wait for the network.
// - Writes run through one serial queue per session, one at a time in the order made, so a later write
//   (e.g. deleting a set) never overtakes an earlier one it depends on (inserting it). Every write carries
//   a `WriteTarget` naming the item it saves, for per-item save status.
// - Dependencies are injected: `now` (the one clock for every timestamp), `scheduler` (timers, for retry
//   backoff), `newId` (client-generated UUIDs make every insert safely retryable) and the repository.
//
// - Bad signal: a failing write (thrown, `unknown`, `not-signed-in`) stays at the head of the queue and is
//   retried after 1 s, doubling to a 30 s cap, for as long as the session lives; later writes wait behind
//   it. `hasUnsaved` is set from its first failure (the banner). After 3 failures its item and every item
//   queued behind it are listed in `notSaved` (the marker, generic over `WriteTarget`); `retryNow()` retries
//   at once and restarts the backoff. A write the server rejects (`invalid-input`, `not-found`, `conflict`)
//   is not retried: its `rollback` undoes the optimistic change and `rejection` reports it.
//
// Extending (later tickets): add an operation that updates the snapshot with `setWorkout` and calls
// `enqueue(target, write, rollback)`. Retries, markers and rollback come from the queue (`runQueue`);
// draining before finish belongs there too, not in the operations.
//
// - Finish: `finish()` retries a failing write at once, then waits for the queue to drain. If a write fails
//   again meanwhile it refuses (`unsaved`) and the workout stays in progress. Otherwise it closes the open
//   phase with `finishTimer` and calls `repository.finish` directly (not queued, so a failure is reported
//   instead of retried in the background), using one `now` for the end time and the totals.
//
// Nothing is persisted locally: unsaved writes are lost if the app is killed.
import { newSetCompletedAt, nextSetNumber, renumberSets, validateSetInput, type SetInput, type SetInputFailure } from '../domain/index.ts'
import { moveItem, nextPosition } from '../domain/index.ts'
import { finishTimer, toggleTimer } from '../domain/index.ts'
import type {
  Workout,
  WorkoutExercise,
  WorkoutRepository,
  WorkoutSet,
  WorkoutWriteError,
  WorkoutWriteResult,
} from './workoutRepository.ts'

/** Timers, injected so tests control time. */
export type Scheduler = {
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export type WorkoutSessionDeps = {
  repository: WorkoutRepository
  /** The device clock: the source of every timestamp the session writes. */
  now: () => Date
  scheduler: Scheduler
  /** A new UUID for client-created rows. */
  newId: () => string
}

/** A library exercise to add to the workout: what the exercise card shows before the write is saved. */
export type ExerciseToAdd = { id: string; name: string; isCompound: boolean; equipment: string | null }

/** The item a queued write saves. */
export type WriteTarget =
  | { kind: 'set'; id: string }
  | { kind: 'exercise'; id: string }
  | { kind: 'timer' }
  | { kind: 'notes' }

export type WorkoutSessionState = {
  /** The workout as the user sees it, including changes not saved yet. */
  workout: Workout
  /** Writes queued or in flight. */
  pendingWrites: number
  /** A write has failed and not succeeded since: show the "unsaved changes" banner. */
  hasUnsaved: boolean
  /**
   * Items to mark "not saved" (see `isNotSaved`): once the oldest write has failed 3 times, its item and
   * every item waiting behind it. Cleared as their writes succeed.
   */
  notSaved: WriteTarget[]
  /** The last write the server refused (not a network failure); its change was rolled back. */
  rejection: { target: WriteTarget; error: WorkoutWriteError } | null
}

/** `ok: false` lists the invalid fields; nothing was changed or queued. */
export type LogSetResult = { ok: true; setId: string } | { ok: false; failures: SetInputFailure[] }
/** `ok: false` lists the invalid fields; nothing was changed or queued. */
export type EditSetResult = { ok: true } | { ok: false; failures: SetInputFailure[] }

/**
 * `unsaved`: writes (or the finish itself) keep failing, e.g. no signal; `rejected`: the server refused
 * to finish. Either way the workout is still in progress.
 */
export type FinishResult = { ok: true } | { ok: false; reason: 'unsaved' | 'rejected' }

export type WorkoutSession = {
  getState(): WorkoutSessionState
  /** Calls `listener` after every state change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Logs a set on a workout exercise of this workout: numbered after its sets, completed now. */
  logSet(workoutExerciseId: string, input: SetInput): LogSetResult
  /** Changes a logged set's weight, reps, RPE and warm-up flag; its set number and logged time stay. */
  editSet(setId: string, input: SetInput): EditSetResult
  /** Deletes a logged set; the exercise's remaining sets are renumbered 1..n (as `delete_set` does). */
  deleteSet(setId: string): void
  /**
   * Retries the failing write now (the "not saved" tap) and restarts its backoff at 1 s. Does nothing
   * while a write is in flight or nothing is failing.
   */
  retryNow(): void
  /** Clears `rejection` once the user has seen it. */
  dismissRejection(): void
  /** Adds an exercise at the end, with no target. Returns the new workout exercise's id. */
  addExercise(exercise: ExerciseToAdd): string
  /** Removes a workout exercise with its sets (the UI confirms first when it has sets). */
  removeExercise(workoutExerciseId: string): void
  /**
   * Moves a workout exercise one place up (−1) or down (+1), renumbering positions 0..n−1, and saves the
   * full order. False (nothing changed or saved) when it can't move that way.
   */
  moveExercise(workoutExerciseId: string, offset: -1 | 1): boolean
  /** Flips the Rest/Active phase now (closing the open phase into its total) and saves the timer state. */
  toggleTimer(): void
  /** Sets the workout's notes (blank = none) and saves them; does nothing when they're unchanged. */
  saveNotes(notes: string): void
  /**
   * Drains the queue, then ends the workout now with the final timer totals. Refuses, leaving the workout
   * in progress, while writes keep failing. The UI blocks other changes until it settles.
   */
  finish(): Promise<FinishResult>
}

const FIRST_RETRY_MS = 1000
const MAX_RETRY_MS = 30_000

/** Wait before retry number `step + 1`: 1 s doubling to a 30 s cap. */
function retryDelayMs(step: number): number {
  return Math.min(FIRST_RETRY_MS * 2 ** step, MAX_RETRY_MS)
}

/** Failed attempts after which a write's item shows "not saved". */
const NOT_SAVED_AFTER_FAILURES = 3

/** Whether `target` is marked "not saved" in `state`. */
export function isNotSaved(state: WorkoutSessionState, target: WriteTarget): boolean {
  return state.notSaved.some((item) => targetKey(item) === targetKey(target))
}

/** Identifies a write target, whatever its kind ("set:<id>", "timer"). */
function targetKey(target: WriteTarget): string {
  return 'id' in target ? `${target.kind}:${target.id}` : target.kind
}

/**
 * Errors where the server refused the write itself: retrying can't help, so the change is rolled back.
 * `unknown` (incl. network failures) and `not-signed-in` (the session may come back) are retried.
 */
const REJECTIONS: ReadonlySet<WorkoutWriteError> = new Set(['invalid-input', 'not-found', 'conflict'])

type QueuedWrite = {
  target: WriteTarget
  run: () => Promise<WorkoutWriteResult>
  /** Undoes the write's optimistic change when the server rejects it. */
  rollback: (workout: Workout) => Workout
  /** Failed attempts so far. */
  failures: number
}

export function createWorkoutSession(initial: Workout, deps: WorkoutSessionDeps): WorkoutSession {
  let state: WorkoutSessionState = {
    workout: initial,
    pendingWrites: 0,
    hasUnsaved: false,
    notSaved: [],
    rejection: null,
  }
  const listeners = new Set<() => void>()
  const queue: QueuedWrite[] = []
  let queueRunning = false
  // Retries of the write at the head of the queue since its backoff last restarted.
  let backoffStep = 0
  // The backoff wait in progress, if any: its timer and how to end it early.
  let pendingRetry: { handle: unknown; wake: () => void } | null = null
  // Waiting for the queue to drain (finish): told 'drained' when it empties, 'failing' when a write fails.
  let drainWaiters: ((outcome: 'drained' | 'failing') => void)[] = []

  function notifyDrainWaiters(outcome: 'drained' | 'failing') {
    const waiters = drainWaiters
    drainWaiters = []
    for (const waiter of waiters) waiter(outcome)
  }

  function setState(next: WorkoutSessionState) {
    state = next
    for (const listener of listeners) listener()
  }

  function setWorkout(workout: Workout) {
    setState({ ...state, workout })
  }

  function updateExercise(workoutExerciseId: string, change: (item: WorkoutExercise) => WorkoutExercise) {
    const exercises = state.workout.exercises.map((item) => (item.id === workoutExerciseId ? change(item) : item))
    setWorkout({ ...state.workout, exercises })
  }

  /** `workout` with one workout exercise changed (unchanged when it's no longer there). */
  function withExercise(
    workout: Workout,
    workoutExerciseId: string,
    change: (item: WorkoutExercise) => WorkoutExercise,
  ): Workout {
    return {
      ...workout,
      exercises: workout.exercises.map((item) => (item.id === workoutExerciseId ? change(item) : item)),
    }
  }

  function exerciseHoldingSet(setId: string): WorkoutExercise {
    const item = state.workout.exercises.find((candidate) => candidate.sets.some((set) => set.id === setId))
    if (!item) throw new Error(`No set ${setId} in this workout`)
    return item
  }

  /** Queues a write. `rollback` undoes its optimistic change if the server rejects it (default: none). */
  function enqueue(
    target: WriteTarget,
    run: () => Promise<WorkoutWriteResult>,
    rollback: (workout: Workout) => Workout = (workout) => workout,
  ) {
    queue.push({ target, run, rollback, failures: 0 })
    setState({ ...state, ...queueStatus() })
    void runQueue()
  }

  /** The state fields derived from the queue. */
  function queueStatus(): Pick<WorkoutSessionState, 'pendingWrites' | 'hasUnsaved' | 'notSaved'> {
    const headFailures = queue[0]?.failures ?? 0
    const notSaved: WriteTarget[] = []
    if (headFailures >= NOT_SAVED_AFTER_FAILURES) {
      for (const write of queue) {
        const seen = notSaved.some((item) => targetKey(item) === targetKey(write.target))
        if (!seen) notSaved.push(write.target)
      }
    }
    return { pendingWrites: queue.length, hasUnsaved: headFailures > 0, notSaved }
  }

  /** Runs queued writes one at a time, oldest first. A failing write is retried and blocks later ones. */
  async function runQueue() {
    if (queueRunning) return
    queueRunning = true
    while (queue.length > 0) {
      const write = queue[0] as QueuedWrite
      let result: WorkoutWriteResult
      try {
        result = await write.run()
      } catch {
        result = { ok: false, error: 'unknown' }
      }
      if (result.ok) {
        queue.shift()
        backoffStep = 0
        setState({ ...state, ...queueStatus() })
        continue
      }
      if (REJECTIONS.has(result.error)) {
        queue.shift()
        backoffStep = 0
        setState({
          ...state,
          ...queueStatus(),
          workout: write.rollback(state.workout),
          rejection: { target: write.target, error: result.error },
        })
        continue
      }
      write.failures += 1
      setState({ ...state, ...queueStatus() })
      notifyDrainWaiters('failing')
      const delay = retryDelayMs(backoffStep)
      backoffStep += 1
      await waitForRetry(delay)
    }
    queueRunning = false
    notifyDrainWaiters('drained')
  }

  /** Retries a failing write at once, then waits until the queue empties or a write fails. */
  function drain(): Promise<'drained' | 'failing'> {
    if (queue.length === 0) return Promise.resolve('drained')
    return new Promise((resolve) => {
      drainWaiters.push(resolve)
      wakeRetry()
    })
  }

  /** Ends a backoff wait early and restarts the backoff at 1 s. */
  function wakeRetry() {
    if (!pendingRetry) return
    const { handle, wake } = pendingRetry
    pendingRetry = null
    deps.scheduler.clearTimeout(handle)
    backoffStep = 0
    wake()
  }

  /** Resolves after `ms`, or earlier on `retryNow`. */
  function waitForRetry(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const handle = deps.scheduler.setTimeout(() => {
        pendingRetry = null
        resolve()
      }, ms)
      pendingRetry = { handle, wake: resolve }
    })
  }

  return {
    getState: () => state,

    retryNow() {
      wakeRetry()
    },

    dismissRejection() {
      if (state.rejection) setState({ ...state, rejection: null })
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    logSet(workoutExerciseId, input) {
      const validation = validateSetInput(input)
      if (!validation.ok) return validation
      const item = state.workout.exercises.find((candidate) => candidate.id === workoutExerciseId)
      if (!item) throw new Error(`No workout exercise ${workoutExerciseId} in this workout`)

      const set: WorkoutSet = {
        id: deps.newId(),
        setNumber: nextSetNumber(item.sets),
        weightLb: input.weightLb,
        reps: input.reps,
        rpe: input.rpe,
        isWarmup: input.isWarmup,
        completedAt: newSetCompletedAt(state.workout, deps.now().toISOString()),
      }
      updateExercise(workoutExerciseId, (current) => ({
        ...current,
        sets: [...current.sets, set],
      }))
      enqueue(
        { kind: 'set', id: set.id },
        () => deps.repository.logSet({ ...set, workoutExerciseId }),
        (workout) => ({
          ...workout,
          exercises: workout.exercises.map((current) =>
            current.id === workoutExerciseId
              ? { ...current, sets: current.sets.filter((candidate) => candidate.id !== set.id) }
              : current,
          ),
        }),
      )
      return { ok: true, setId: set.id }
    },

    editSet(setId, input) {
      const validation = validateSetInput(input)
      if (!validation.ok) return validation
      const item = exerciseHoldingSet(setId)

      const previous = item.sets.find((set) => set.id === setId) as WorkoutSet
      const restore = { weightLb: previous.weightLb, reps: previous.reps, rpe: previous.rpe, isWarmup: previous.isWarmup }
      const change = { weightLb: input.weightLb, reps: input.reps, rpe: input.rpe, isWarmup: input.isWarmup }
      updateExercise(item.id, (current) => ({
        ...current,
        sets: current.sets.map((set) => (set.id === setId ? { ...set, ...change } : set)),
      }))
      enqueue(
        { kind: 'set', id: setId },
        () => deps.repository.updateSet(setId, change),
        // Restores the values this edit replaced; other changes stay.
        (workout) =>
          withExercise(workout, item.id, (current) => ({
            ...current,
            sets: current.sets.map((set) => (set.id === setId ? { ...set, ...restore } : set)),
          })),
      )
      return { ok: true }
    },

    deleteSet(setId) {
      const item = exerciseHoldingSet(setId)
      const index = item.sets.findIndex((set) => set.id === setId)
      const deleted = item.sets[index] as WorkoutSet
      updateExercise(item.id, (current) => ({
        ...current,
        sets: renumberSets(current.sets.filter((set) => set.id !== setId)),
      }))
      enqueue(
        { kind: 'set', id: setId },
        () => deps.repository.deleteSet(setId),
        // Puts the set back where it was and renumbers 1..n, as before the delete.
        (workout) =>
          withExercise(workout, item.id, (current) =>
            current.sets.some((set) => set.id === setId)
              ? current
              : { ...current, sets: renumberSets([...current.sets.slice(0, index), deleted, ...current.sets.slice(index)]) },
          ),
      )
    },

    addExercise(exercise) {
      const item: WorkoutExercise = {
        id: deps.newId(),
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        exerciseArchived: false,
        isCompound: exercise.isCompound,
        equipment: exercise.equipment,
        position: nextPosition(state.workout.exercises.map((current) => current.position)),
        targetSets: null,
        targetReps: null,
        sets: [],
      }
      setWorkout({ ...state.workout, exercises: [...state.workout.exercises, item] })
      const workoutId = state.workout.id
      enqueue(
        { kind: 'exercise', id: item.id },
        () => deps.repository.addExercise(workoutId, exercise.id, item.id),
        (workout) => ({ ...workout, exercises: workout.exercises.filter((current) => current.id !== item.id) }),
      )
      return item.id
    },

    removeExercise(workoutExerciseId) {
      if (!state.workout.exercises.some((item) => item.id === workoutExerciseId)) {
        throw new Error(`No workout exercise ${workoutExerciseId} in this workout`)
      }
      const exercises = state.workout.exercises.filter((item) => item.id !== workoutExerciseId)
      setWorkout({ ...state.workout, exercises })
      enqueue({ kind: 'exercise', id: workoutExerciseId }, () => deps.repository.removeExercise(workoutExerciseId))
    },

    moveExercise(workoutExerciseId, offset) {
      const exercises = moveItem(state.workout.exercises, workoutExerciseId, offset)
      if (!exercises) return false
      setWorkout({ ...state.workout, exercises })
      const workoutId = state.workout.id
      const ids = exercises.map((item) => item.id)
      enqueue({ kind: 'exercise', id: workoutExerciseId }, () => deps.repository.reorderExercises(workoutId, ids))
      return true
    },

    toggleTimer() {
      const { id } = state.workout
      const timer = toggleTimer(state.workout.timer, deps.now().toISOString())
      setWorkout({ ...state.workout, timer })
      enqueue({ kind: 'timer' }, () => deps.repository.saveTimer(id, timer))
    },

    saveNotes(text) {
      const notes = text.trim() === '' ? null : text
      const previous = state.workout.notes
      if (notes === previous) return
      const { id } = state.workout
      setWorkout({ ...state.workout, notes })
      enqueue(
        { kind: 'notes' },
        () => deps.repository.saveNotes(id, notes),
        (workout) => (workout.notes === notes ? { ...workout, notes: previous } : workout),
      )
    },

    async finish() {
      if (state.workout.endedAt !== null) throw new Error('This workout is already finished')
      if ((await drain()) === 'failing') return { ok: false, reason: 'unsaved' }

      const { id, timer } = state.workout
      const endedAt = deps.now().toISOString()
      const totals = finishTimer(timer, endedAt)
      let result: WorkoutWriteResult
      try {
        result = await deps.repository.finish(id, endedAt, totals)
      } catch {
        result = { ok: false, error: 'unknown' }
      }
      if (!result.ok) return { ok: false, reason: REJECTIONS.has(result.error) ? 'rejected' : 'unsaved' }
      setWorkout({ ...state.workout, endedAt, timer: { ...state.workout.timer, ...totals } })
      return { ok: true }
    },
  }
}
