// Set numbers within one workout exercise: 1..n, no gaps.

/** The number for a newly logged set: one more than the highest, 1 when there are none. */
export function nextSetNumber(sets: readonly { setNumber: number }[]): number {
  return sets.reduce((max, set) => Math.max(max, set.setNumber), 0) + 1
}

/**
 * The number for a newly logged set. A working set goes at the end. A warm-up goes before the first
 * working set, whenever it is added (so warm-ups stay ahead of working sets), or at the end if there is
 * no working set yet. Mirrors the database's `log_set`.
 */
export function newSetNumber(sets: readonly { setNumber: number; isWarmup: boolean }[], isWarmup: boolean): number {
  if (!isWarmup) return nextSetNumber(sets)
  const firstWorking = sets.reduce((min, set) => (set.isWarmup ? min : Math.min(min, set.setNumber)), Infinity)
  return firstWorking === Infinity ? nextSetNumber(sets) : firstWorking
}

/** The sets with `set` added at its number: those at or after it move down one; ordered by set number. */
export function withSetInserted<T extends { setNumber: number }>(sets: readonly T[], set: T): T[] {
  return [...sets.map((current) => (current.setNumber >= set.setNumber ? { ...current, setNumber: current.setNumber + 1 } : current)), set].sort(
    (a, b) => a.setNumber - b.setNumber,
  )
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
