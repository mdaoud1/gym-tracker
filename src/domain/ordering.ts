import type { HistorySet } from './types.ts'

/** Milliseconds since the epoch for an ISO-8601 timestamp. */
export function epochMs(iso: string): number {
  return Date.parse(iso)
}

/** Orders ids ascending by plain string comparison: the deterministic last-resort tie-break. */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Orders sets earliest first: completed-at, then set number, then set id (deterministic). */
export function compareSetsEarliestFirst(a: HistorySet, b: HistorySet): number {
  return (
    epochMs(a.completedAt) - epochMs(b.completedAt) ||
    a.setNumber - b.setNumber ||
    compareIds(a.id, b.id)
  )
}

/** Orders workouts earliest first: started-at, then workout id (deterministic). */
export function compareWorkoutsEarliestFirst(
  a: { workoutId: string; workoutStartedAt: string },
  b: { workoutId: string; workoutStartedAt: string },
): number {
  return epochMs(a.workoutStartedAt) - epochMs(b.workoutStartedAt) || compareIds(a.workoutId, b.workoutId)
}
