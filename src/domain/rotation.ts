import { epochMs } from './ordering.ts'
import type { FinishedWorkoutRef, SplitDayRef } from './types.ts'

/**
 * The split day to suggest for Today: the split day after (by position, wrapping) the split
 * day of the most recently ended workout that belongs to the active split; the first split
 * day if there is none. Null when the active split has no split days (or there is no active
 * split). Workouts with no split day (empty, or the split day was deleted) or another split's
 * split day are ignored. When several such workouts share the latest ended-at, the one whose
 * split day comes later in rotation counts as the last, so the result never depends on input order.
 */
export function nextSplitDay(
  splitDays: SplitDayRef[],
  finishedWorkouts: FinishedWorkoutRef[],
): SplitDayRef | null {
  const rotation = [...splitDays].sort((a, b) => a.position - b.position)
  if (rotation.length === 0) return null

  let lastIndex = -1
  let lastEndedAt = -Infinity
  for (const workout of finishedWorkouts) {
    const index = rotation.findIndex((splitDay) => splitDay.id === workout.splitDayId)
    if (index === -1) continue
    const endedAt = epochMs(workout.endedAt)
    if (endedAt > lastEndedAt || (endedAt === lastEndedAt && index > lastIndex)) {
      lastEndedAt = endedAt
      lastIndex = index
    }
  }

  return rotation[(lastIndex + 1) % rotation.length] ?? null
}
