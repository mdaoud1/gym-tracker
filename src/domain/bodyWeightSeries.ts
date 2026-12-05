import type { BodyWeightPoint } from './types.ts'

/** Oldest date first. `YYYY-MM-DD` strings sort as calendar dates. */
function byMeasuredOn(a: BodyWeightPoint, b: BodyWeightPoint): number {
  return a.measuredOn < b.measuredOn ? -1 : a.measuredOn > b.measuredOn ? 1 : 0
}

/** Body-weight chart points: oldest date first, one per date (a later duplicate replaces an earlier one). */
export function bodyWeightSeries(entries: readonly BodyWeightPoint[]): BodyWeightPoint[] {
  const byDate = new Map<string, number>()
  for (const entry of entries) byDate.set(entry.measuredOn, entry.weightLb)
  return [...byDate].map(([measuredOn, weightLb]) => ({ measuredOn, weightLb })).sort(byMeasuredOn)
}

/** The entries after `saved` is logged: it replaces any entry on its date (one entry per date). */
export function withBodyWeightSaved<T extends BodyWeightPoint>(entries: readonly T[], saved: T): T[] {
  return [...entries.filter((entry) => entry.measuredOn !== saved.measuredOn), saved]
}

/** The entry with the newest date (the body-weight prefill), or null with no entries. */
export function latestBodyWeight<T extends BodyWeightPoint>(entries: readonly T[]): T | null {
  return entries.reduce<T | null>((newest, entry) => (newest === null || byMeasuredOn(entry, newest) > 0 ? entry : newest), null)
}

/** The entry logged on `measuredOn` (a save on that date replaces it), or null. */
export function bodyWeightOn<T extends BodyWeightPoint>(entries: readonly T[], measuredOn: string): T | null {
  return entries.find((entry) => entry.measuredOn === measuredOn) ?? null
}

/** A copy of the entries, newest date first. */
export function bodyWeightsNewestFirst<T extends BodyWeightPoint>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => byMeasuredOn(b, a))
}
