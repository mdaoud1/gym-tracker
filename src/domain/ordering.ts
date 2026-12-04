import type { HistorySet } from './types.ts'

/** Milliseconds since the epoch for an ISO-8601 timestamp. */
export function time(iso: string): number {
  return Date.parse(iso)
}

/** Orders sets earliest first: completed-at, then set number, then set id (deterministic). */
export function compareSetsEarliestFirst(a: HistorySet, b: HistorySet): number {
  return (
    time(a.completedAt) - time(b.completedAt) ||
    a.setNumber - b.setNumber ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}
