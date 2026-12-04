// Undoing one failed optimistic split change against the current state, so a save that fails late
// never clobbers edits made (and saved) while it was pending.
import { byName, byPosition } from '../domain/index.ts'

type Identified = { id: string }
type Positioned = { id: string; position: number }

/**
 * Puts `previous` back on the item, but only while it still shows the `attempted` values; if it has
 * changed since (a later edit), that later edit is kept. Returns `items` itself when nothing changes.
 */
export function undoFields<T extends Identified>(items: T[], id: string, attempted: Partial<T>, previous: Partial<T>): T[] {
  const item = items.find((candidate) => candidate.id === id)
  const keys = Object.keys(attempted) as (keyof T)[]
  if (!item || !keys.every((key) => item[key] === attempted[key])) return items
  return items.map((candidate) => (candidate === item ? { ...candidate, ...previous } : candidate))
}

/**
 * Makes `previousId` active again (none when null), but only while `attemptedId` is still the active
 * split (or, for a failed "make inactive", none is active).
 */
export function undoActive<T extends Identified & { isActive: boolean }>(
  splits: T[],
  attemptedId: string | null,
  previousId: string | null,
): T[] {
  const activeId = splits.find((split) => split.isActive)?.id ?? null
  if (activeId !== attemptedId) return splits
  return splits.map((split) => ({ ...split, isActive: split.id === previousId }))
}

/** Puts a split back in name order, inactive if another split became active meanwhile; never twice. */
export function restoreRemovedSplit<T extends Identified & { name: string; isActive: boolean }>(splits: T[], removed: T): T[] {
  if (splits.some((split) => split.id === removed.id)) return splits
  const isActive = removed.isActive && !splits.some((split) => split.isActive)
  return [...splits, { ...removed, isActive }].sort(byName)
}

/** Puts a split day or exercise back in position order; never twice. */
export function restoreRemoved<T extends Positioned>(items: T[], removed: T): T[] {
  if (items.some((item) => item.id === removed.id)) return items
  return [...items, removed].sort(byPosition)
}

/**
 * Puts the positions from before a failed move back, keeping any other edits to the items. Null when
 * the order is no longer the one the move produced (another move happened since): then only the
 * repository knows the saved order.
 */
export function undoMove<T extends Positioned>(items: T[], attemptedOrder: readonly string[], previous: readonly T[]): T[] | null {
  const currentOrder = [...items].sort(byPosition).map((item) => item.id)
  if (currentOrder.length !== attemptedOrder.length || currentOrder.some((id, index) => id !== attemptedOrder[index])) {
    return null
  }
  const previousPositions = new Map(previous.map((item) => [item.id, item.position]))
  return items.map((item) => ({ ...item, position: previousPositions.get(item.id) ?? item.position })).sort(byPosition)
}
