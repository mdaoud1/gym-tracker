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

/** What the user enters for one set, before it is saved. */
export type SetInput = {
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
}

export type SetInputField = 'weight' | 'reps' | 'rpe'

/** Why a field was rejected. */
export type SetInputFailureReason = 'outOfRange' | 'tooManyDecimals' | 'notWholeNumber' | 'notHalfStep'

export type SetInputFailure = {
  field: SetInputField
  reason: SetInputFailureReason
}

/** Either ok, or every failure found (one per field at most). */
export type SetInputValidation = { ok: true } | { ok: false; failures: SetInputFailure[] }

/** Which weight button was tapped: + is up, − is down. */
export type WeightStepDirection = 'up' | 'down'

/** Suggested values for a new set. null means leave the field empty. RPE is never prefilled. */
export type SetPrefill = {
  weightLb: number | null
  reps: number | null
  isWarmup: boolean
}

/** What prefill looks at, in fallback order. */
export type SetPrefillSource = {
  /** Sets already logged for this workout exercise, in any order. */
  currentSets: readonly (SetInput & { setNumber: number })[]
  /** The exercise's Last time, as returned by `lastTime`. */
  lastTime: LastTime | null
  /** The split day's target reps for this exercise, if the workout came from a split day. */
  targetReps: number | null
}
