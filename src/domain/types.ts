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

/** The heaviest working set ever logged for an exercise. */
export type HeaviestEver = {
  weightLb: number
  reps: number
  completedAt: string
}

/** A workout's top set for an exercise: its heaviest working set. */
export type TopSet = {
  weightLb: number
  reps: number
  completedAt: string
}

/** One point of an exercise's progress series: a finished workout's top set. */
export type ProgressPoint = {
  workoutId: string
  workoutStartedAt: string
  weightLb: number
  reps: number
}

/** One day of the active split, for rotation. Rotation order is by position (gaps allowed). */
export type SplitDayRef = {
  id: string
  position: number
}

/** A finished workout, for rotation. splitDayId is null for an empty workout or a deleted day. */
export type FinishedWorkoutRef = {
  splitDayId: string | null
  endedAt: string
}

/** The Rest/Active timer's current phase. */
export type TimerPhase = 'active' | 'rest'

/** Timer state as stored on the workout. Totals cover closed phases only. */
export type TimerState = {
  phase: TimerPhase
  phaseStartedAt: string
  activeSeconds: number
  restSeconds: number
}

/** Active and Rest totals in whole seconds. */
export type TimerTotals = {
  activeSeconds: number
  restSeconds: number
}
