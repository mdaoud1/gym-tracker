import type { FinishedWorkoutRef, HistorySet, SetInput, TimerState, TimerTotals } from '../domain/index.ts'

/** One logged set in a workout. Weights are pounds. */
export type WorkoutSet = {
  id: string
  setNumber: number
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
  completedAt: string
}

/** A set to insert: a logged set plus the workout exercise it belongs to. The id is client-generated. */
export type NewWorkoutSet = WorkoutSet & { workoutExerciseId: string }

/** One exercise in a workout, with its sets by set number. */
export type WorkoutExercise = {
  id: string
  exerciseId: string
  exerciseName: string
  exerciseArchived: boolean
  isCompound: boolean
  equipment: string | null
  position: number
  /** Copied from the split day when the workout started; null for exercises added later. */
  targetSets: number | null
  targetReps: number | null
  /** This workout's note on the exercise; null for none. */
  notes: string | null
  sets: WorkoutSet[]
}

/** A workout with its exercises (by position) and their sets. */
export type Workout = {
  id: string
  splitDayId: string | null
  /** The split day's current name; null for an empty workout or a deleted split day. */
  splitDayName: string | null
  startedAt: string
  /** null while in progress. */
  endedAt: string | null
  timer: TimerState
  notes: string | null
  exercises: WorkoutExercise[]
}

/** A finished workout as History lists it. */
export type FinishedWorkoutSummary = {
  id: string
  startedAt: string
  endedAt: string
  /** The split day's current name; null for an empty workout or a deleted split day. */
  splitDayName: string | null
  activeSeconds: number
  restSeconds: number
  workingSetCount: number
  warmupSetCount: number
}

/**
 * Why a workout write failed. `conflict`: a workout is already in progress, or a set number is already
 * taken. `not-found`: missing or not the signed-in user's. `invalid-input`, `not-found` and `conflict` are
 * the server refusing the write (retrying can't help); `unknown` (e.g. no network) and `not-signed-in` may
 * succeed on retry.
 */
export type WorkoutWriteError = 'invalid-input' | 'not-found' | 'conflict' | 'not-signed-in' | 'unknown'

export type StartWorkoutResult = { ok: true; workoutId: string } | { ok: false; error: WorkoutWriteError }
export type WorkoutWriteResult = { ok: true } | { ok: false; error: WorkoutWriteError }

export type WorkoutRepository = {
  /**
   * The signed-in user's finished workouts as rotation refs (split day id, ended at), oldest first.
   * In-progress workouts are left out. Throws when they can't be loaded.
   */
  listFinished(): Promise<FinishedWorkoutRef[]>
  /**
   * The signed-in user's finished workouts for History, newest first (by ended-at). In-progress workouts
   * are left out. Throws when they can't be loaded.
   */
  listFinishedSummaries(): Promise<FinishedWorkoutSummary[]>
  /** The signed-in user's in-progress workout, or null. Throws when it can't be loaded. */
  getInProgress(): Promise<Workout | null>
  /** One of the signed-in user's workouts, or null when missing. Throws when it can't be loaded. */
  get(workoutId: string): Promise<Workout | null>
  /**
   * Every logged set of these exercises across the user's workouts (finished and in progress, archived
   * exercises included), keyed by exercise id; every requested id is a key, with [] when it has no sets.
   * For Last time and Heaviest ever. Throws when they can't be loaded.
   */
  exerciseHistory(exerciseIds: readonly string[]): Promise<Record<string, HistorySet[]>>
  /**
   * Starts a workout at `startedAt` (the client's clock) in the Active phase with zero totals. With a split
   * day, copies its exercises in order with their targets. `conflict` when one is already in progress;
   * `not-found` when the split day isn't the user's.
   */
  start(splitDayId: string | null, startedAt: string): Promise<StartWorkoutResult>
  /**
   * Inserts a set under its client-generated id at its set number; the sets at or after that number move
   * down one (how a warm-up goes before the working sets, see `newSetNumber`). Retry-safe: when a set with
   * that id already exists, the earlier attempt reached the server and this counts as success (nothing
   * moves again). `invalid-input` for values the database
   * refuses (see `validateSetInput`); `not-found` when the workout exercise isn't the user's.
   */
  logSet(set: NewWorkoutSet): Promise<WorkoutWriteResult>
  /**
   * Changes a set's weight, reps, RPE and warm-up flag. Never changes its set number or `completedAt`.
   * `invalid-input` for values the database refuses; `not-found` when the set is missing or not the user's.
   */
  updateSet(setId: string, input: SetInput): Promise<WorkoutWriteResult>
  /**
   * Deletes a set and renumbers the rest of its workout exercise's sets 1..n in order (`delete_set`).
   * Retry-safe: a set that no longer exists (or isn't the user's) succeeds without changing anything.
   */
  deleteSet(setId: string): Promise<WorkoutWriteResult>
  /**
   * Adds an exercise at the end of the workout (one past the highest position) under its client-generated
   * id, with no targets. Retry-safe: an existing workout exercise with that id counts as success.
   * `not-found` when the workout isn't the user's or the exercise can't be read.
   */
  addExercise(workoutId: string, exerciseId: string, id: string): Promise<WorkoutWriteResult>
  /**
   * Removes a workout exercise with its sets. Idempotent: one already gone (or never visible to the user)
   * counts as success and changes nothing, so a retried removal never fails.
   */
  removeExercise(workoutExerciseId: string): Promise<WorkoutWriteResult>
  /**
   * Rewrites positions 0..n−1 in the given order in one write. `invalid-input` unless `ids` is exactly the
   * workout's current exercises; `not-found` when the workout isn't the user's.
   */
  reorderExercises(workoutId: string, ids: string[]): Promise<WorkoutWriteResult>
  /**
   * Saves the timer state (phase, phase start, closed-phase totals) on an in-progress workout. Idempotent.
   * `invalid-input` for an unparseable phase start or negative/fractional totals; `not-found` when the
   * workout is missing, finished or not the user's.
   */
  saveTimer(workoutId: string, timer: TimerState): Promise<WorkoutWriteResult>
  /**
   * Ends an in-progress workout at `endedAt` (the client's clock, like started-at) with the final totals
   * (from `finishTimer`). Retry-safe: a workout already finished at that same `endedAt` counts as success.
   * `invalid-input` for an unparseable or too-early end or negative/fractional totals; `not-found` when the
   * workout is missing, not the user's, or already finished at another time.
   */
  finish(workoutId: string, endedAt: string, totals: TimerTotals): Promise<WorkoutWriteResult>
  /** Saves the workout's free-text notes (null clears them), in progress or finished. Idempotent. */
  saveNotes(workoutId: string, notes: string | null): Promise<WorkoutWriteResult>
  /**
   * Saves a workout exercise's note (null clears it), in progress or finished. Idempotent. `not-found` when
   * the workout exercise is missing or not the user's.
   */
  saveExerciseNotes(workoutExerciseId: string, notes: string | null): Promise<WorkoutWriteResult>
  /** Deletes an in-progress workout with its exercises and sets. `not-found` if missing or finished. */
  discard(workoutId: string): Promise<WorkoutWriteResult>
  /** Deletes a finished workout with its exercises and sets. `not-found` if missing or in progress. */
  deleteFinished(workoutId: string): Promise<WorkoutWriteResult>
}
