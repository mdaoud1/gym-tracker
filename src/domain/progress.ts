import { heaviestEver } from './history.ts'
import { time } from './ordering.ts'
import type { HistorySet, ProgressPoint, TopSet } from './types.ts'

/**
 * A workout's heaviest working set for the exercise. Ties go to more reps, then the
 * earlier set (the Heaviest ever rule, limited to one workout). Nothing without working sets.
 */
export function topSet(history: readonly HistorySet[], workoutId: string): TopSet | null {
  return heaviestEver(history.filter((set) => set.workoutId === workoutId))
}

/**
 * One point per finished workout with at least one working set of the exercise, ordered by
 * workout started-at. Each point is that workout's top set. The in-progress workout is left out.
 */
export function progressSeries(history: readonly HistorySet[]): ProgressPoint[] {
  const finishedWorkouts = new Map<string, string>()
  for (const set of history) {
    if (set.workoutEndedAt !== null) finishedWorkouts.set(set.workoutId, set.workoutStartedAt)
  }

  const points: ProgressPoint[] = []
  for (const [workoutId, workoutStartedAt] of finishedWorkouts) {
    const top = topSet(history, workoutId)
    if (top !== null) points.push({ workoutId, workoutStartedAt, weightLb: top.weightLb, reps: top.reps })
  }
  return points.sort(
    (a, b) =>
      time(a.workoutStartedAt) - time(b.workoutStartedAt) ||
      (a.workoutId < b.workoutId ? -1 : a.workoutId > b.workoutId ? 1 : 0),
  )
}
