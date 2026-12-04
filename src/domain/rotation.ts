import { time } from './ordering.ts'
import type { FinishedWorkoutRef, SplitDayRef } from './types.ts'

/**
 * The split day to suggest for Today: the day after (by position, wrapping) the split day
 * of the most recently ended workout that belongs to the active split; the first day if
 * there is none. Null when the active split has no days (or there is no active split).
 * Workouts with no split day (empty, or the day was deleted) or another split's day are ignored.
 */
export function nextSplitDay(
  days: SplitDayRef[],
  finishedWorkouts: FinishedWorkoutRef[],
): SplitDayRef | null {
  const rotation = [...days].sort((a, b) => a.position - b.position)
  if (rotation.length === 0) return null

  let lastIndex = -1
  let lastEndedAt = -Infinity
  for (const workout of finishedWorkouts) {
    const index = rotation.findIndex((day) => day.id === workout.splitDayId)
    if (index === -1) continue
    const endedAt = time(workout.endedAt)
    if (endedAt > lastEndedAt) {
      lastEndedAt = endedAt
      lastIndex = index
    }
  }

  return rotation[(lastIndex + 1) % rotation.length] ?? null
}
