import type { SplitTargets, WorkoutPlanItem } from '../domain/index.ts'

/** One exercise on a split day, with its target sets × reps. */
export type SplitDayExercise = {
  id: string
  exerciseId: string
  exerciseName: string
  /** True when the exercise has been archived (deleted custom); it stays on the split day until removed. */
  exerciseArchived: boolean
  position: number
  targetSets: number
  targetReps: number
}

/** One entry in a split's rotation, with its exercises ordered by position. */
export type SplitDay = {
  id: string
  name: string
  position: number
  exercises: SplitDayExercise[]
}

/** A named training plan: an ordered rotation of split days. At most one split is active. */
export type Split = {
  id: string
  name: string
  isActive: boolean
  days: SplitDay[]
}

/** Why a split write failed. `not-found`: missing or not the signed-in user's split. */
export type SplitWriteError = 'invalid-input' | 'not-found' | 'not-signed-in' | 'unknown'

export type SplitResult = { ok: true; split: Split } | { ok: false; error: SplitWriteError }
export type SplitWriteResult = { ok: true } | { ok: false; error: SplitWriteError }
export type SplitDayResult = { ok: true; splitDay: SplitDay } | { ok: false; error: SplitWriteError }
export type SplitDayExerciseResult =
  | { ok: true; splitDayExercise: SplitDayExercise }
  | { ok: false; error: SplitWriteError }

export type SplitDayExercisesResult =
  | { ok: true; exercises: SplitDayExercise[] }
  | { ok: false; error: SplitWriteError }

export type SplitRepository = {
  /** The signed-in user's splits as trees: split days by position, their exercises by position. */
  list(): Promise<Split[]>
  /** Creates an empty split. The user's first split becomes active. */
  create(name: string): Promise<SplitResult>
  rename(splitId: string, name: string): Promise<SplitWriteResult>
  /** Deletes a split with its split days. Past workouts keep their data. */
  delete(splitId: string): Promise<SplitWriteResult>
  /** Makes the split the user's only active split in one step; null leaves none active. */
  setActive(splitId: string | null): Promise<SplitWriteResult>
  /** Adds an empty split day at the end of the split's rotation. */
  addSplitDay(splitId: string, name: string): Promise<SplitDayResult>
  renameSplitDay(splitDayId: string, name: string): Promise<SplitWriteResult>
  /** Deletes a split day with its exercises; the other days keep their positions. Past workouts keep their data. */
  deleteSplitDay(splitDayId: string): Promise<SplitWriteResult>
  /**
   * Puts the split's days in the given order (positions 0..n−1) in one write. The ids must be exactly
   * the split's current split days, otherwise nothing changes and the result is `invalid-input`.
   */
  reorderSplitDays(splitId: string, splitDayIds: string[]): Promise<SplitWriteResult>
  /**
   * Adds an exercise at the end of a split day with the default targets (3 × 10). `not-found` when the
   * split day isn't the user's or the exercise doesn't exist or isn't readable (another user's custom).
   */
  addSplitDayExercise(splitDayId: string, exerciseId: string): Promise<SplitDayExerciseResult>
  /** Sets target sets × reps; each must be a whole number from 1 to 99, otherwise `invalid-input`. */
  updateSplitDayExerciseTargets(splitDayExerciseId: string, targets: SplitTargets): Promise<SplitWriteResult>
  /** Removes an exercise from its split day; the others keep their positions. */
  removeSplitDayExercise(splitDayExerciseId: string): Promise<SplitWriteResult>
  /**
   * Puts the split day's exercises in the given order (positions 0..n−1) in one write. The ids must be
   * exactly the split day's current exercises, otherwise nothing changes and the result is `invalid-input`.
   */
  reorderSplitDayExercises(splitDayId: string, splitDayExerciseIds: string[]): Promise<SplitWriteResult>
  /**
   * Makes the split day's exercises exactly the given (workout) exercises in that order, see
   * `planSplitDayReplacement`. Returns the saved exercises by position. `invalid-input` for an empty list;
   * `not-found` when the split day isn't the user's or an exercise can't be read. Not atomic: new exercises
   * are saved before old ones are removed, so a failure never loses any, and running it again completes it.
   */
  replaceSplitDayExercises(splitDayId: string, exercises: readonly WorkoutPlanItem[]): Promise<SplitDayExercisesResult>
}
