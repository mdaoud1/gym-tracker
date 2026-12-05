import type { BodyWeightPoint } from './types.ts'

/** Body-weight chart points: oldest date first, one per date (a later duplicate replaces an earlier one). */
export function bodyWeightSeries(entries: readonly BodyWeightPoint[]): BodyWeightPoint[] {
  const byDate = new Map<string, number>()
  for (const entry of entries) byDate.set(entry.measuredOn, entry.weightLb)
  return [...byDate]
    .map(([measuredOn, weightLb]) => ({ measuredOn, weightLb }))
    .sort((a, b) => (a.measuredOn < b.measuredOn ? -1 : a.measuredOn > b.measuredOn ? 1 : 0))
}
