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

/** One set as it appears in the PR list. */
export type PrEntry = {
  weightLb: number
  reps: number
  completedAt: string
}

/** An exercise's PR list: the sets that currently hold each record, plus the 1RM history. */
export type PrList = {
  /** The current heaviest holder, or null. */
  heaviest: PrEntry | null
  /** The current 1RM holder, or null. */
  oneRepMax: PrEntry | null
  /** The current most-reps holders, one per weight, heaviest weight first. */
  mostReps: PrEntry[]
  /** Compound exercises only: every 1RM PR set, oldest first. Empty for isolation. */
  oneRepMaxHistory: PrEntry[]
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
