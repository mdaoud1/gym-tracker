// Ordered lists (split days in a split, exercises on a split day): positions only sort, gaps are harmless.
import { compareIds } from './ordering.ts'

type Positioned = { id: string; position: number }

/** Orders by position, ties by id. */
export function byPosition(a: Positioned, b: Positioned): number {
  return a.position - b.position || compareIds(a.id, b.id)
}

/** Orders names alphabetically ignoring case (plain lowercase comparison), ties by id. */
export function byName(a: { id: string; name: string }, b: { id: string; name: string }): number {
  return compareIds(a.name.toLowerCase(), b.name.toLowerCase()) || compareIds(a.id, b.id)
}

/** The position for an item appended at the end: one past the highest, 0 for an empty list. */
export function nextPosition(positions: readonly number[]): number {
  return Math.max(-1, ...positions) + 1
}

/** True when `orderedIds` is exactly `currentIds` in some order: none missing, none extra, none repeated. */
export function isExactReorder(currentIds: readonly string[], orderedIds: readonly string[]): boolean {
  const current = new Set(currentIds)
  return new Set(orderedIds).size === orderedIds.length && orderedIds.length === current.size && orderedIds.every((id) => current.has(id))
}

/**
 * The list with the item moved `offset` places (in position order; negative is earlier) and positions
 * renumbered 0..n−1, sorted. Null when the item isn't in the list, the offset is 0, or it would move
 * past either end.
 */
export function moveItem<T extends Positioned>(items: readonly T[], id: string, offset: number): T[] | null {
  const ordered = [...items].sort(byPosition)
  const from = ordered.findIndex((item) => item.id === id)
  const to = from + offset
  if (from < 0 || offset === 0 || !Number.isInteger(offset) || to < 0 || to >= ordered.length) return null
  ordered.splice(to, 0, ...ordered.splice(from, 1))
  return ordered.map((item, position) => ({ ...item, position }))
}
