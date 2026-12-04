import { compareSetsEarliestFirst, time } from './ordering.ts'
import type { HeaviestEver, HistorySet, LastTime, WorkoutRef } from './types.ts'

/**
 * The sets from the latest finished workout (other than the viewed one, started before it)
 * with at least one logged set of the exercise, ordered by workout-exercise position then
 * set number. Warm-ups are included. Nothing when there is no such workout.
 */
export function lastTime(history: readonly HistorySet[], viewed: WorkoutRef): LastTime | null {
  const viewedStart = time(viewed.startedAt)
  let latest: HistorySet | null = null
  for (const set of history) {
    const earlierFinished =
      set.workoutEndedAt !== null &&
      set.workoutId !== viewed.id &&
      time(set.workoutStartedAt) < viewedStart
    if (!earlierFinished) continue
    if (latest === null || time(set.workoutStartedAt) > time(latest.workoutStartedAt)) latest = set
  }
  if (latest === null) return null

  const workoutId = latest.workoutId
  const sets = history
    .filter((set) => set.workoutId === workoutId)
    .sort((a, b) => a.workoutExercisePosition - b.workoutExercisePosition || a.setNumber - b.setNumber)
  return { workoutStartedAt: latest.workoutStartedAt, sets }
}

/**
 * The heaviest working set over the whole history, including the in-progress workout.
 * Ties go to more reps, then the earlier set. Nothing when there are no working sets.
 */
export function heaviestEver(history: readonly HistorySet[]): HeaviestEver | null {
  let best: HistorySet | null = null
  for (const set of history) {
    if (set.isWarmup) continue
    if (best === null || isHeavierSet(set, best)) best = set
  }
  if (best === null) return null
  return { weightLb: best.weightLb, reps: best.reps, completedAt: best.completedAt }
}

/** Heavier weight wins; ties go to more reps, then the earlier set. */
function isHeavierSet(candidate: HistorySet, current: HistorySet): boolean {
  if (candidate.weightLb !== current.weightLb) return candidate.weightLb > current.weightLb
  if (candidate.reps !== current.reps) return candidate.reps > current.reps
  return compareSetsEarliestFirst(candidate, current) < 0
}
