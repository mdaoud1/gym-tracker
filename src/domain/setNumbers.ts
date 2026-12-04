// Set numbers within one workout exercise: 1..n, no gaps.

/** The number for a newly logged set: one more than the highest, 1 when there are none. */
export function nextSetNumber(sets: readonly { setNumber: number }[]): number {
  return sets.reduce((max, set) => Math.max(max, set.setNumber), 0) + 1
}
