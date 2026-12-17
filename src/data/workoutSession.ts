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
// Saved workout + pending changes (how rollback and numbering stay consistent)
// - The session keeps `saved`, the workout as the server has it (the loaded workout plus every write that
//   succeeded), and the queue of pending changes. Each change is a pure `apply(workout)`; the snapshot is
//   always `saved` with the pending changes replayed on top, in order.
// - A change's write is built from `saved` when it reaches the head of the queue (the server is then in
//   exactly that state, because writes run one at a time). So a logged set is sent with the set number
//   that follows the sets the server has, and a reorder sends exactly the server's exercises. Set numbers
//   and positions on screen come from the same replay, so they always agree with what is sent.
// - Rollback is dropping the rejected change and replaying the rest: a later edit of the same set survives,
//   a set logged behind a rejected delete is renumbered after the restored set, no gap is left behind a
//   rejected set. A change whose item is gone from `saved` by then (e.g. editing a set whose insert was
//   rejected) has nothing to save and is dropped silently.
//
// - Bad signal: a failing write (thrown, `unknown`, `not-signed-in`) stays at the head of the queue and is
//   retried after 1 s, doubling to a 30 s cap, for as long as the session lives; later writes wait behind
//   it. `hasUnsaved` is set from its first failure (the banner). After 3 failures its item and every item
//   queued behind it are listed in `notSaved` (the marker, generic over `WriteTarget`); `retryNow()` retries
//   at once and restarts the backoff. A write the server rejects (`invalid-input`, `not-found`, `conflict`)
//   is not retried: its change is dropped (rolled back) and `rejection` reports it.
//
// Extending (later tickets): add an operation that builds a `Change` (`apply` + `write`) and calls
// `enqueue`. Retries, markers and rollback come from the queue (`runQueue`); draining before finish
// belongs there too, not in the operations.
//
// - Finish: `finish()` retries a failing write at once, then waits for the queue to drain. If a write fails
//   again meanwhile it refuses (`unsaved`) and the workout stays in progress. Otherwise it closes the open
//   phase with `finishTimer` and calls `repository.finish` directly (not queued, so a failure is reported
//   instead of retried in the background), using one `now` for the end time and the totals.
// - Discard: `discard()` stops the queue (no more retries), drops pending writes and deletes the workout
//   (discards it while in progress, deletes it once finished).
//   If the delete fails, the snapshot shows only what was saved and the session carries on.
// - `dispose()` stops the session for good: pending writes are dropped and no timer is left.
//
// Open sessions (`createWorkoutSessions`): at most one session per workout. Closing a session (leaving the
// screen) while writes are pending keeps it saving them in the background; reopening that workout
// meanwhile returns the same session, so nothing is lost or numbered twice. Once it has nothing pending it
// is forgotten (no timers left) and the next open starts fresh from the loaded workout.
//
// Nothing is persisted locally: unsaved writes are lost if the app is killed.
import { newSetCompletedAt, newSetNumber, renumberSets, validateSetInput, withSetInserted, type SetInput, type SetInputFailure } from '../domain/index.ts'
import { isInProgress, moveItem, nextPosition } from '../domain/index.ts'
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
  | { kind: 'exerciseNotes'; id: string }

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
   * Moves a workout exercise `offset` places (negative is up; a drag can move it several places at once),
   * renumbering positions 0..n−1, and saves the full order. False (nothing changed or saved) when it
   * can't move that way.
   */
  moveExercise(workoutExerciseId: string, offset: number): boolean
  /** Flips the Rest/Active phase now (closing the open phase into its total) and saves the timer state. */
  toggleTimer(): void
  /** Sets the workout's notes (blank = none) and saves them; does nothing when they're unchanged. */
  saveNotes(notes: string): void
  /** Sets a workout exercise's note (blank = none) and saves it; does nothing when it's unchanged. */
  saveExerciseNotes(workoutExerciseId: string, notes: string): void
  /**
   * Drains the queue, then ends the workout now with the final timer totals. Refuses, leaving the workout
   * in progress, while writes keep failing. The UI blocks other changes until it settles.
   */
  finish(): Promise<FinishResult>
  /**
   * Stops the queue (no more retries), drops pending writes and deletes the workout: a discard while in
   * progress, a delete once finished. On failure the workout shows only what was saved, and the session
   * carries on.
   */
  discard(): Promise<WorkoutWriteResult>
  /** Stops the session for good: pending writes are dropped and no timer is left. */
  dispose(): void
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

/** A pending change: how it looks on screen and how it is saved. */
type Change = {
  target: WriteTarget
  /** The change applied to a workout (the snapshot replays every pending change on top of `saved`). */
  apply: (workout: Workout) => Workout
  /**
   * The repository write, built from the workout as the server has it (`saved`) when the change reaches
   * the head of the queue. Null when there is nothing left to save (its item is gone).
   */
  write: (saved: Workout) => (() => Promise<WorkoutWriteResult>) | null
}

type QueuedWrite = Change & {
  /** The write built for this change; kept so every retry sends the same request. */
  request: (() => Promise<WorkoutWriteResult>) | null | undefined
  /** Failed attempts so far. */
  failures: number
}

/** `workout` with one workout exercise changed (unchanged when it isn't there). */
function withExercise(workout: Workout, workoutExerciseId: string, change: (item: WorkoutExercise) => WorkoutExercise): Workout {
  return {
    ...workout,
    exercises: workout.exercises.map((item) => (item.id === workoutExerciseId ? change(item) : item)),
  }
}

/** The set with this id in `workout`, if any. */
function findSet(workout: Workout, setId: string): WorkoutSet | undefined {
  for (const item of workout.exercises) {
    const set = item.sets.find((candidate) => candidate.id === setId)
    if (set) return set
  }
  return undefined
}

function hasExercise(workout: Workout, workoutExerciseId: string): boolean {
  return workout.exercises.some((item) => item.id === workoutExerciseId)
}

export function createWorkoutSession(initial: Workout, deps: WorkoutSessionDeps): WorkoutSession {
  // The workout as the server has it: the loaded workout plus every write that succeeded.
  let saved = initial
  let state: WorkoutSessionState = {
    workout: initial,
    pendingWrites: 0,
    hasUnsaved: false,
    notSaved: [],
    rejection: null,
  }
  const listeners = new Set<() => void>()
  let queue: QueuedWrite[] = []
  let queueRunning = false
  // Set by `dispose`: nothing runs or retries any more.
  let disposed = false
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

  /** Recomputes the snapshot: `saved` with the pending changes replayed, and the queue status. */
  function refresh(extra: Partial<WorkoutSessionState> = {}) {
    const workout = queue.reduce((current, write) => write.apply(current), saved)
    setState({ ...state, ...queueStatus(), workout, ...extra })
  }

  function exerciseHoldingSet(setId: string): WorkoutExercise {
    const item = state.workout.exercises.find((candidate) => candidate.sets.some((set) => set.id === setId))
    if (!item) throw new Error(`No set ${setId} in this workout`)
    return item
  }

  /** Shows a change at once and queues its write. */
  function enqueue(change: Change) {
    if (disposed) throw new Error('This workout session is closed')
    queue.push({ ...change, request: undefined, failures: 0 })
    refresh()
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
    while (queue.length > 0 && !disposed) {
      const write = queue[0] as QueuedWrite
      if (write.request === undefined) write.request = write.write(saved)
      if (write.request === null) {
        // Nothing left to save: its item is already gone on the server.
        queue.shift()
        refresh()
        continue
      }
      let result: WorkoutWriteResult
      try {
        result = await write.request()
      } catch {
        result = { ok: false, error: 'unknown' }
      }
      if (queue[0] !== write) {
        // Dropped meanwhile (discard): only keep `saved` true to the server.
        if (result.ok) saved = write.apply(saved)
        refresh()
        continue
      }
      if (result.ok) {
        saved = write.apply(saved)
        queue.shift()
        backoffStep = 0
        refresh()
        continue
      }
      if (REJECTIONS.has(result.error)) {
        queue.shift()
        backoffStep = 0
        refresh({ rejection: { target: write.target, error: result.error } })
        continue
      }
      write.failures += 1
      refresh()
      notifyDrainWaiters('failing')
      const delay = retryDelayMs(backoffStep)
      backoffStep += 1
      await waitForRetry(delay)
    }
    queueRunning = false
    notifyDrainWaiters(queue.length === 0 ? 'drained' : 'failing')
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

  /** Drops every pending write and ends any backoff wait; a write in flight finishes unseen. */
  function dropPending() {
    queue = []
    if (pendingRetry) {
      deps.scheduler.clearTimeout(pendingRetry.handle)
      const { wake } = pendingRetry
      pendingRetry = null
      wake()
    }
    backoffStep = 0
    refresh()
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
      if (!hasExercise(state.workout, workoutExerciseId)) {
        throw new Error(`No workout exercise ${workoutExerciseId} in this workout`)
      }

      const id = deps.newId()
      const completedAt = newSetCompletedAt(state.workout, deps.now().toISOString())
      const values = { weightLb: input.weightLb, reps: input.reps, rpe: input.rpe, isWarmup: input.isWarmup }
      // Numbered against the sets it is replayed on: a working set at the end, a warm-up before the first
      // working set (moving the working sets down), as the database's log_set does.
      const apply = (workout: Workout) =>
        withExercise(workout, workoutExerciseId, (item) => ({
          ...item,
          sets: withSetInserted(item.sets, { id, setNumber: newSetNumber(item.sets, values.isWarmup), ...values, completedAt }),
        }))
      enqueue({
        target: { kind: 'set', id },
        apply,
        write: (savedWorkout) => {
          const set = findSet(apply(savedWorkout), id)
          return set ? () => deps.repository.logSet({ ...set, workoutExerciseId }) : null
        },
      })
      return { ok: true, setId: id }
    },

    editSet(setId, input) {
      const validation = validateSetInput(input)
      if (!validation.ok) return validation
      exerciseHoldingSet(setId)

      const change = { weightLb: input.weightLb, reps: input.reps, rpe: input.rpe, isWarmup: input.isWarmup }
      enqueue({
        target: { kind: 'set', id: setId },
        apply: (workout) => ({
          ...workout,
          exercises: workout.exercises.map((item) =>
            item.sets.some((set) => set.id === setId)
              ? { ...item, sets: item.sets.map((set) => (set.id === setId ? { ...set, ...change } : set)) }
              : item,
          ),
        }),
        write: (savedWorkout) => (findSet(savedWorkout, setId) ? () => deps.repository.updateSet(setId, change) : null),
      })
      return { ok: true }
    },

    deleteSet(setId) {
      exerciseHoldingSet(setId)
      enqueue({
        target: { kind: 'set', id: setId },
        // The exercise's remaining sets are renumbered 1..n, as `delete_set` does.
        apply: (workout) => ({
          ...workout,
          exercises: workout.exercises.map((item) =>
            item.sets.some((set) => set.id === setId)
              ? { ...item, sets: renumberSets(item.sets.filter((set) => set.id !== setId)) }
              : item,
          ),
        }),
        write: (savedWorkout) => (findSet(savedWorkout, setId) ? () => deps.repository.deleteSet(setId) : null),
      })
    },

    addExercise(exercise) {
      const id = deps.newId()
      const workoutId = state.workout.id
      enqueue({
        target: { kind: 'exercise', id },
        apply: (workout) =>
          hasExercise(workout, id)
            ? workout
            : {
                ...workout,
                exercises: [
                  ...workout.exercises,
                  {
                    id,
                    exerciseId: exercise.id,
                    exerciseName: exercise.name,
                    exerciseArchived: false,
                    isCompound: exercise.isCompound,
                    equipment: exercise.equipment,
                    position: nextPosition(workout.exercises.map((current) => current.position)),
                    targetSets: null,
                    targetReps: null,
                    notes: null,
                    sets: [],
                  },
                ],
              },
        write: () => () => deps.repository.addExercise(workoutId, exercise.id, id),
      })
      return id
    },

    removeExercise(workoutExerciseId) {
      if (!hasExercise(state.workout, workoutExerciseId)) {
        throw new Error(`No workout exercise ${workoutExerciseId} in this workout`)
      }
      enqueue({
        target: { kind: 'exercise', id: workoutExerciseId },
        apply: (workout) => ({ ...workout, exercises: workout.exercises.filter((item) => item.id !== workoutExerciseId) }),
        write: (savedWorkout) =>
          hasExercise(savedWorkout, workoutExerciseId) ? () => deps.repository.removeExercise(workoutExerciseId) : null,
      })
    },

    moveExercise(workoutExerciseId, offset) {
      if (!moveItem(state.workout.exercises, workoutExerciseId, offset)) return false
      const workoutId = state.workout.id
      enqueue({
        target: { kind: 'exercise', id: workoutExerciseId },
        apply: (workout) => {
          const exercises = moveItem(workout.exercises, workoutExerciseId, offset)
          return exercises ? { ...workout, exercises } : workout
        },
        write: (savedWorkout) => {
          const exercises = moveItem(savedWorkout.exercises, workoutExerciseId, offset)
          if (!exercises) return null
          const ids = exercises.map((item) => item.id)
          return () => deps.repository.reorderExercises(workoutId, ids)
        },
      })
      return true
    },

    toggleTimer() {
      const { id } = state.workout
      const timer = toggleTimer(state.workout.timer, deps.now().toISOString())
      enqueue({
        target: { kind: 'timer' },
        apply: (workout) => ({ ...workout, timer }),
        write: () => () => deps.repository.saveTimer(id, timer),
      })
    },

    saveNotes(text) {
      const notes = text.trim() === '' ? null : text
      if (notes === state.workout.notes) return
      const { id } = state.workout
      enqueue({
        target: { kind: 'notes' },
        apply: (workout) => ({ ...workout, notes }),
        write: () => () => deps.repository.saveNotes(id, notes),
      })
    },

    saveExerciseNotes(workoutExerciseId, text) {
      const item = state.workout.exercises.find((current) => current.id === workoutExerciseId)
      if (!item) throw new Error(`No workout exercise ${workoutExerciseId} in this workout`)
      const notes = text.trim() === '' ? null : text
      if (notes === item.notes) return
      const withNotes = (workout: Workout): Workout => ({
        ...workout,
        exercises: workout.exercises.map((current) => (current.id === workoutExerciseId ? { ...current, notes } : current)),
      })
      enqueue({
        target: { kind: 'exerciseNotes', id: workoutExerciseId },
        apply: withNotes,
        // Nothing to save once the exercise was removed.
        write: (savedWorkout) =>
          hasExercise(savedWorkout, workoutExerciseId)
            ? () => deps.repository.saveExerciseNotes(workoutExerciseId, notes)
            : null,
      })
    },

    async finish() {
      if (!isInProgress(state.workout)) throw new Error('This workout is already finished')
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
      saved = { ...saved, endedAt, timer: { ...saved.timer, ...totals } }
      refresh()
      return { ok: true }
    },

    async discard() {
      dropPending()
      const { id } = state.workout
      try {
        return await (isInProgress(saved) ? deps.repository.discard(id) : deps.repository.deleteFinished(id))
      } catch {
        return { ok: false, error: 'unknown' }
      }
    },

    dispose() {
      disposed = true
      dropPending()
    },
  }
}

/** The open workout sessions: at most one per workout (see the header). */
export type WorkoutSessions = {
  /** The session for this workout: the one still open or saving, else a new one from `workout`. */
  open(workout: Workout): WorkoutSession
  /** The screen showing `session` closed: it is forgotten once nothing is left to save. */
  close(session: WorkoutSession): void
}

export function createWorkoutSessions(deps: WorkoutSessionDeps): WorkoutSessions {
  const sessions = new Map<string, { session: WorkoutSession; closed: boolean; stopWatching: () => void }>()

  function forget(workoutId: string) {
    const entry = sessions.get(workoutId)
    if (!entry) return
    entry.stopWatching()
    entry.session.dispose()
    sessions.delete(workoutId)
  }

  return {
    open(workout) {
      const existing = sessions.get(workout.id)
      if (existing) {
        existing.closed = false
        return existing.session
      }
      const session = createWorkoutSession(workout, deps)
      const entry = {
        session,
        closed: false,
        stopWatching: session.subscribe(() => {
          if (entry.closed && session.getState().pendingWrites === 0) forget(workout.id)
        }),
      }
      sessions.set(workout.id, entry)
      return session
    },

    close(session) {
      for (const [workoutId, entry] of sessions) {
        if (entry.session !== session) continue
        entry.closed = true
        if (session.getState().pendingWrites === 0) forget(workoutId)
      }
    },
  }
}
