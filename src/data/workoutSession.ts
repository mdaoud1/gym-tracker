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
// Extending (later tickets): add an operation that updates the snapshot with `setWorkout` and calls
// `enqueue(target, write)`. Retries, "not saved" markers, rollback and draining before finish belong in
// the queue (`runQueue`), not in the operations.
//
// Current limits: a failed write is dropped (no retry, no rollback). Nothing is persisted locally.
import { nextSetNumber, renumberSets, validateSetInput, type SetInput, type SetInputFailure } from '../domain/index.ts'
import { moveItem, nextPosition } from '../domain/index.ts'
import { toggleTimer } from '../domain/index.ts'
import type {
  Workout,
  WorkoutExercise,
  WorkoutRepository,
  WorkoutSet,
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

/** The item a queued write saves. Later tickets add notes. */
export type WriteTarget = { kind: 'set'; id: string } | { kind: 'exercise'; id: string } | { kind: 'timer' }

export type WorkoutSessionState = {
  /** The workout as the user sees it, including changes not saved yet. */
  workout: Workout
  /** Writes queued or in flight. */
  pendingWrites: number
}

/** `ok: false` lists the invalid fields; nothing was changed or queued. */
export type LogSetResult = { ok: true; setId: string } | { ok: false; failures: SetInputFailure[] }
/** `ok: false` lists the invalid fields; nothing was changed or queued. */
export type EditSetResult = { ok: true } | { ok: false; failures: SetInputFailure[] }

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
}

type QueuedWrite = {
  target: WriteTarget
  run: () => Promise<WorkoutWriteResult>
}

export function createWorkoutSession(initial: Workout, deps: WorkoutSessionDeps): WorkoutSession {
  let state: WorkoutSessionState = { workout: initial, pendingWrites: 0 }
  const listeners = new Set<() => void>()
  const queue: QueuedWrite[] = []
  let queueRunning = false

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

  function exerciseHoldingSet(setId: string): WorkoutExercise {
    const item = state.workout.exercises.find((candidate) => candidate.sets.some((set) => set.id === setId))
    if (!item) throw new Error(`No set ${setId} in this workout`)
    return item
  }

  function enqueue(target: WriteTarget, run: () => Promise<WorkoutWriteResult>) {
    queue.push({ target, run })
    setState({ ...state, pendingWrites: queue.length })
    void runQueue()
  }

  /** Runs queued writes one at a time, oldest first. */
  async function runQueue() {
    if (queueRunning) return
    queueRunning = true
    while (queue.length > 0) {
      const write = queue[0] as QueuedWrite
      try {
        await write.run()
      } catch {
        // Dropped for now: retries and the "not saved" marker come with ticket 04.
      }
      queue.shift()
      setState({ ...state, pendingWrites: queue.length })
    }
    queueRunning = false
  }

  return {
    getState: () => state,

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
        completedAt: deps.now().toISOString(),
      }
      updateExercise(workoutExerciseId, (current) => ({
        ...current,
        sets: [...current.sets, set],
      }))
      enqueue({ kind: 'set', id: set.id }, () => deps.repository.logSet({ ...set, workoutExerciseId }))
      return { ok: true, setId: set.id }
    },

    editSet(setId, input) {
      const validation = validateSetInput(input)
      if (!validation.ok) return validation
      const item = exerciseHoldingSet(setId)

      const change = { weightLb: input.weightLb, reps: input.reps, rpe: input.rpe, isWarmup: input.isWarmup }
      updateExercise(item.id, (current) => ({
        ...current,
        sets: current.sets.map((set) => (set.id === setId ? { ...set, ...change } : set)),
      }))
      enqueue({ kind: 'set', id: setId }, () => deps.repository.updateSet(setId, change))
      return { ok: true }
    },

    deleteSet(setId) {
      const item = exerciseHoldingSet(setId)
      updateExercise(item.id, (current) => ({
        ...current,
        sets: renumberSets(current.sets.filter((set) => set.id !== setId)),
      }))
      enqueue({ kind: 'set', id: setId }, () => deps.repository.deleteSet(setId))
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
      enqueue({ kind: 'exercise', id: item.id }, () => deps.repository.addExercise(workoutId, exercise.id, item.id))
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
  }
}
