// Plain domain records. No classes or framework types, so each maps 1:1 to a Swift struct.
// Timestamps are ISO-8601 UTC strings exactly as the database returns them. Weights are pounds.

/** One logged set of one exercise, with the workout context the rules need. */
export type HistorySet = {
  id: string
  workoutId: string
  workoutStartedAt: string
  /** null while the workout is in progress. */
  workoutEndedAt: string | null
  workoutExerciseId: string
  workoutExercisePosition: number
  setNumber: number
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
  completedAt: string
}

/** The workout being viewed. */
export type WorkoutRef = {
  id: string
  startedAt: string
}

/** The sets of an exercise from the most recent earlier finished workout that included it. */
export type LastTime = {
  workoutStartedAt: string
  sets: HistorySet[]
}

/** A kind of PR, listed here in badge priority order: 1RM > heaviest > most reps. */
export type PrType = 'oneRepMax' | 'heaviest' | 'mostReps'

/** The PRs of one set, recomputed from the exercise's full history. */
export type SetPrs = {
  set: HistorySet
  /** Every PR type this set set when it was logged, in badge priority order. */
  achieved: PrType[]
  /** The PR types it still holds (beaten ones dropped; compound 1RMs kept), in badge priority order. */
  held: PrType[]
  /** The single badge to show: the highest-priority held type, or null. */
  badge: PrType | null
}

/** The heaviest working set ever logged for an exercise. */
export type HeaviestEver = {
  weightLb: number
  reps: number
  completedAt: string
}
