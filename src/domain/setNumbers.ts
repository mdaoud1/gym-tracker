// Set numbers within one workout exercise: 1..n, no gaps.

/** The number for a newly logged set: one more than the highest, 1 when there are none. */
export function nextSetNumber(sets: readonly { setNumber: number }[]): number {
  return sets.reduce((max, set) => Math.max(max, set.setNumber), 0) + 1
}

/** The sets numbered 1..n in their current order (mirrors the database's `delete_set`). */
export function renumberSets<T extends { setNumber: number }>(sets: readonly T[]): T[] {
  return sets.map((set, index) => ({ ...set, setNumber: index + 1 }))
}

/**
 * `completed_at` for a newly logged set: `now` while the workout is in progress; the workout's end once it
 * is finished, so a set added later sorts inside that workout and never counts as newer than later ones.
 */
export function newSetCompletedAt(workout: { endedAt: string | null }, now: string): string {
  return workout.endedAt ?? now
}
