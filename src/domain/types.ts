// Plain domain records. No classes or framework types, so each maps 1:1 to a Swift struct.
// Timestamps are ISO-8601 UTC strings exactly as the database returns them. Weights are pounds.
import type { Equipment, Muscle } from './exerciseVocabulary.ts'

/** One logged set of one exercise, with the workout context the rules need. */
export type HistorySet = {
  id: string
  workoutId: string
  workoutStartedAt: string
  /** null while the workout is in progress. */
  workoutEndedAt: string | null
  workoutExerciseId: string
  workoutExercisePosition: number
  /** The note on this set's workout exercise (that workout only); null for none. */
  workoutExerciseNotes: string | null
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

/** The workout being viewed with its current sets, per workout exercise (a `Workout` tree fits). */
export type ViewedWorkout = {
  id: string
  startedAt: string
  /** null while in progress. */
  endedAt: string | null
  exercises: readonly {
    id: string
    exerciseId: string
    position: number
    notes: string | null
    sets: readonly {
      id: string
      setNumber: number
      weightLb: number
      reps: number
      rpe: number | null
      isWarmup: boolean
      completedAt: string
    }[]
  }[]
}

/** The sets of an exercise from the most recent earlier finished workout that included it. */
export type LastTime = {
  workoutStartedAt: string
  sets: HistorySet[]
  /** That workout's notes on the exercise, by workout-exercise position (blank ones left out). */
  notes: string[]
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
  /**
   * The held types this set is still the current record for, in badge priority order. Differs
   * from `held` only for a compound 1RM a later heavier single beat (kept as history, not current).
   */
  current: PrType[]
  /** The single badge to show: the highest-priority held type, or null. */
  badge: PrType | null
}

/**
 * A set's weight, reps and completed-at: how Heaviest ever, a top set and
 * the PR list show one set.
 */
export type SetSummary = {
  weightLb: number
  reps: number
  completedAt: string
}

/** An exercise's PR list: the sets that currently hold each PR type, plus the 1RM history. */
export type PrList = {
  /** The current heaviest holder, or null. */
  heaviest: SetSummary | null
  /** The current 1RM holder, or null. */
  oneRepMax: SetSummary | null
  /** The current most-reps holders, one per weight, heaviest weight first. */
  mostReps: SetSummary[]
  /** Compound exercises only: every 1RM PR set, oldest first. Empty for isolation. */
  oneRepMaxHistory: SetSummary[]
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

/** A split for Today: whether it is the active one, and its split days. */
export type ActiveSplitRef<D extends SplitDayRef = SplitDayRef> = {
  isActive: boolean
  days: readonly D[]
}

/** What Today shows once splits and finished workouts are known. */
export type TodayPlan<S, D> =
  | { kind: 'no-splits' }
  | { kind: 'no-active-split' }
  | { kind: 'no-split-days'; split: S }
  | { kind: 'next'; split: S; day: D }

/** The Rest/Active timer's current phase. `idle`: a new workout's timer, not started until the first tap. */
export type TimerPhase = 'idle' | 'active' | 'rest'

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

/** One body-weight chart point. `measuredOn` is a calendar date, `YYYY-MM-DD` (no time zone). */
export type BodyWeightPoint = {
  measuredOn: string
  weightLb: number
}

/** What the user enters to log their body weight. */
export type BodyWeightInput = {
  /** Calendar date, `YYYY-MM-DD`. */
  measuredOn: string
  weightLb: number
}

export type BodyWeightInputField = 'weight' | 'measuredOn'

/** Why a field was rejected. */
export type BodyWeightInputFailureReason = 'outOfRange' | 'tooManyDecimals' | 'notADate' | 'inFuture'

export type BodyWeightInputFailure = {
  field: BodyWeightInputField
  reason: BodyWeightInputFailureReason
}

/** Either ok, or every failure found (one per field at most). */
export type BodyWeightInputValidation = { ok: true } | { ok: false; failures: BodyWeightInputFailure[] }

/** Which weight button was tapped: + is up, − is down. */
export type WeightStepDirection = 'up' | 'down'

/** Suggested values for a new set. null means leave the field empty. RPE is never prefilled. */
export type SetPrefill = {
  weightLb: number | null
  reps: number | null
  isWarmup: boolean
}

/** A set already logged in this workout exercise, as prefill sees it. */
export type LoggedSetInput = {
  setNumber: number
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
}

/** What prefill looks at, in fallback order. */
export type SetPrefillSource = {
  /** Sets already logged for this workout exercise, in any order. */
  currentSets: readonly LoggedSetInput[]
  /** The exercise's Last time, as returned by `lastTime`. */
  lastTime: LastTime | null
  /** The split day's target reps for this exercise, if the workout came from a split day. */
  targetReps: number | null
}

/** What the user enters for a custom exercise, on create or edit. */
export type CustomExerciseInput = {
  name: string
  /** At least one. Still checked against `MUSCLES` at runtime (values can come from the database). */
  primaryMuscles: readonly Muscle[]
  /** Null for none. Still checked against `EQUIPMENT` at runtime. */
  equipment: Equipment | null
  isCompound: boolean
  /** Free text, one step per line; null for none. */
  instructions: string | null
}

export type CustomExerciseField = 'name' | 'primaryMuscles' | 'equipment'

/** Why a field was rejected: left empty, or holding a value outside its vocabulary. */
export type CustomExerciseFailureReason = 'empty' | 'notInVocabulary'

export type CustomExerciseFailure = {
  field: CustomExerciseField
  reason: CustomExerciseFailureReason
}

/**
 * Either ok with the input as it should be saved (name and instructions trimmed, blank
 * instructions null, muscles without duplicates), or every failure found (one per field at most).
 */
export type CustomExerciseValidation =
  | { ok: true; input: CustomExerciseInput }
  | { ok: false; failures: CustomExerciseFailure[] }

/** A split day exercise's plan: how many sets of how many reps. */
export type SplitTargets = {
  targetSets: number
  targetReps: number
}

/** An exercise on a split day, as compared with a workout. */
export type SplitDayItem = SplitTargets & { id: string; exerciseId: string; position: number }

/** A workout's exercise as a plan: its targets are null when it was added during or after the workout. */
export type WorkoutPlanItem = { exerciseId: string; targetSets: number | null; targetReps: number | null }

/** What replacing a split day's exercises with a workout's does. */
export type SplitDayReplacement = {
  /** The split day's exercises afterwards, in order; `id` is null for a new one. */
  items: (SplitTargets & { id: string | null; exerciseId: string; position: number })[]
  addedExerciseIds: string[]
  /** The split day exercises (row ids) that go away. */
  removedIds: string[]
  /** False when the split day already has these exercises in this order. */
  changed: boolean
}

export type SplitTargetField = 'targetSets' | 'targetReps'

export type SplitTargetFailureReason = 'outOfRange' | 'notWholeNumber'

export type SplitTargetFailure = {
  field: SplitTargetField
  reason: SplitTargetFailureReason
}

/** Either ok, or every failure found (one per field at most). */
export type SplitTargetValidation = { ok: true } | { ok: false; failures: SplitTargetFailure[] }

/** Which target button was tapped: + is up, − is down. */
export type TargetStepDirection = 'up' | 'down'

/** What exercise search looks at. The data layer's exercise has these fields and more. */
export type SearchableExercise = {
  id: string
  name: string
  /** Values from `MUSCLES`. */
  primaryMuscles: readonly string[]
  /** When a custom exercise was archived; null if active. Archived exercises never match. */
  archivedAt: string | null
}
