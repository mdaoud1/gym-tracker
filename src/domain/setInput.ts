// Set input rules: validation before save, the −/+ weight step, and prefill for a new set.
// Validation mirrors the `sets` table checks so nothing the database would refuse is queued.
import type {
  LoggedSetInput,
  SetInput,
  SetInputFailure,
  SetInputValidation,
  SetPrefill,
  SetPrefillSource,
  WeightStepDirection,
} from './types.ts'

export const MIN_WEIGHT_LB = 0
/** Largest value `numeric(6, 2)` holds. */
export const MAX_WEIGHT_LB = 9999.99
const WEIGHT_STEP_LB = 5
const MIN_REPS = 1
/** Largest value Postgres `integer` holds. */
const MAX_REPS = 2147483647
const MIN_RPE = 1
const MAX_RPE = 10

export function validateSetInput(input: SetInput): SetInputValidation {
  const failures: SetInputFailure[] = []

  if (!(input.weightLb >= MIN_WEIGHT_LB && input.weightLb <= MAX_WEIGHT_LB)) {
    failures.push({ field: 'weight', reason: 'outOfRange' })
  } else if (!hasAtMostTwoDecimals(input.weightLb)) {
    failures.push({ field: 'weight', reason: 'tooManyDecimals' })
  }

  if (!Number.isInteger(input.reps)) {
    failures.push({ field: 'reps', reason: 'notWholeNumber' })
  } else if (input.reps < MIN_REPS || input.reps > MAX_REPS) {
    failures.push({ field: 'reps', reason: 'outOfRange' })
  }

  if (input.rpe !== null) {
    if (!(input.rpe >= MIN_RPE && input.rpe <= MAX_RPE)) {
      failures.push({ field: 'rpe', reason: 'outOfRange' })
    } else if (!Number.isInteger(input.rpe * 2)) {
      failures.push({ field: 'rpe', reason: 'notHalfStep' })
    }
  }

  return failures.length === 0 ? { ok: true } : { ok: false, failures }
}

/**
 * The −/+ buttons: 5 lb from the value exactly as entered (no snapping to multiples of 5),
 * clamped to the valid weight range and rounded to 2 decimals to drop floating-point noise.
 */
export function stepWeight(weightLb: number, direction: WeightStepDirection): number {
  const stepped = weightLb + (direction === 'up' ? WEIGHT_STEP_LB : -WEIGHT_STEP_LB)
  const clamped = Math.min(MAX_WEIGHT_LB, Math.max(MIN_WEIGHT_LB, stepped))
  return Math.round(clamped * 100) / 100
}

/**
 * Values for a new set: the previous set of this workout exercise; else Last time's first set;
 * else no weight, the split day's target reps (if any), not a warm-up. RPE is never prefilled.
 */
export function prefillSet(source: SetPrefillSource): SetPrefill {
  const previous = source.currentSets.reduce<LoggedSetInput | null>(
    (latest, set) => (latest === null || set.setNumber > latest.setNumber ? set : latest),
    null,
  )
  if (previous) return copyOf(previous)
  const lastTimeFirst = source.lastTime?.sets[0]
  if (lastTimeFirst) return copyOf(lastTimeFirst)
  return { weightLb: null, reps: source.targetReps, isWarmup: false }
}

function copyOf(set: SetInput): SetPrefill {
  return { weightLb: set.weightLb, reps: set.reps, isWarmup: set.isWarmup }
}

/** Tolerant of binary floating point: 0.29 * 100 is 28.999999999999996, still two decimals. */
export function hasAtMostTwoDecimals(value: number): boolean {
  const hundredths = value * 100
  return Math.abs(hundredths - Math.round(hundredths)) < 1e-6
}
