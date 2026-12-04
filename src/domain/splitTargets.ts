// Split day exercise targets: defaults for a newly added exercise, validation before save, and the −/+ step.
import type { SplitTargetFailure, SplitTargets, SplitTargetValidation, TargetStepDirection } from './types.ts'

const MIN_TARGET = 1
const MAX_TARGET = 99

/** What an exercise gets when it is added to a split day: 3 sets × 10 reps. */
export const DEFAULT_SPLIT_TARGETS: SplitTargets = { targetSets: 3, targetReps: 10 }

/** Target sets and target reps are whole numbers from 1 to 99. */
export function validateSplitTargets(targets: SplitTargets): SplitTargetValidation {
  const failures: SplitTargetFailure[] = []
  for (const field of ['targetSets', 'targetReps'] as const) {
    const value = targets[field]
    if (!Number.isInteger(value)) failures.push({ field, reason: 'notWholeNumber' })
    else if (value < MIN_TARGET || value > MAX_TARGET) failures.push({ field, reason: 'outOfRange' })
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures }
}

/** The −/+ buttons: one at a time, clamped to 1..99. */
export function stepTarget(value: number, direction: TargetStepDirection): number {
  const stepped = Math.round(value) + (direction === 'up' ? 1 : -1)
  return Math.min(MAX_TARGET, Math.max(MIN_TARGET, stepped))
}
