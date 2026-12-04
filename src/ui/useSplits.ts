import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Split, SplitDay, SplitRepository, SplitWriteError } from '../data/index.ts'

/** What a split change returns to the screen: ok, or why it failed (the change has been undone). */
export type SplitChangeResult = { ok: true } | { ok: false; error: SplitWriteError }

export type SplitActions = {
  create(name: string): Promise<SplitChangeResult>
  rename(splitId: string, name: string): Promise<SplitChangeResult>
  remove(splitId: string): Promise<SplitChangeResult>
  setActive(splitId: string | null): Promise<SplitChangeResult>
  addSplitDay(splitId: string, name: string): Promise<SplitChangeResult>
  renameSplitDay(splitId: string, splitDayId: string, name: string): Promise<SplitChangeResult>
  removeSplitDay(splitId: string, splitDayId: string): Promise<SplitChangeResult>
  /** Moves a split day one place earlier (-1) or later (+1) in the rotation. */
  moveSplitDay(splitId: string, splitDayId: string, offset: -1 | 1): Promise<SplitChangeResult>
}

export type SplitsState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready'; splits: Split[] } & SplitActions)

function byName(a: Split, b: Split): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id)
}

function byPosition(a: SplitDay, b: SplitDay): number {
  return a.position - b.position || a.id.localeCompare(b.id)
}

/** Repository calls can reject (e.g. a dropped connection); treat that like any other failed save. */
async function attempt<T extends { ok: boolean }>(call: () => Promise<T>): Promise<T | { ok: false; error: 'unknown' }> {
  try {
    return await call()
  } catch {
    return { ok: false, error: 'unknown' }
  }
}

/**
 * Loads the signed-in user's splits once and saves each change as it is made. Changes show at once;
 * if a save fails, that change alone is undone (other changes made meanwhile are kept).
 */
export function useSplits(repository: SplitRepository): SplitsState {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; splits: Split[] }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    repository
      .list()
      .then((splits) => active && setState({ status: 'ready', splits }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  const update = useCallback((change: (splits: Split[]) => Split[]) => {
    setState((current) => (current.status === 'ready' ? { status: 'ready', splits: change(current.splits) } : current))
  }, [])

  const updateDays = useCallback(
    (splitId: string, change: (days: SplitDay[]) => SplitDay[]) =>
      update((splits) => splits.map((split) => (split.id === splitId ? { ...split, days: change(split.days) } : split))),
    [update],
  )

  // The latest rendered splits, so an action can note what to restore before it changes anything.
  const latest = useRef<Split[]>([])
  latest.current = state.status === 'ready' ? state.splits : []

  const actions = useMemo<SplitActions>(() => {
    const daysOf = (splitId: string) => latest.current.find((split) => split.id === splitId)?.days ?? []

    return {
      async create(name) {
        const result = await attempt(() => repository.create(name))
        if (result.ok) update((splits) => [...splits, result.split].sort(byName))
        return result.ok ? { ok: true } : result
      },

      async rename(splitId, name) {
        const previous = latest.current.find((split) => split.id === splitId)?.name
        const rename = (to: string) => (splits: Split[]) =>
          splits.map((split) => (split.id === splitId ? { ...split, name: to } : split)).sort(byName)
        update(rename(name.trim()))
        const result = await attempt(() => repository.rename(splitId, name))
        if (!result.ok && previous !== undefined) update(rename(previous))
        return result
      },

      async remove(splitId) {
        const removed = latest.current.find((split) => split.id === splitId)
        update((splits) => splits.filter((split) => split.id !== splitId))
        const result = await attempt(() => repository.delete(splitId))
        if (!result.ok && removed) update((splits) => [...splits, removed].sort(byName))
        return result
      },

      async setActive(splitId) {
        const previousActiveId = latest.current.find((split) => split.isActive)?.id ?? null
        const activate = (id: string | null) => (splits: Split[]) =>
          splits.map((split) => ({ ...split, isActive: split.id === id }))
        update(activate(splitId))
        const result = await attempt(() => repository.setActive(splitId))
        if (!result.ok) update(activate(previousActiveId))
        return result
      },

      async addSplitDay(splitId, name) {
        const result = await attempt(() => repository.addSplitDay(splitId, name))
        if (result.ok) updateDays(splitId, (days) => [...days, result.splitDay].sort(byPosition))
        return result.ok ? { ok: true } : result
      },

      async renameSplitDay(splitId, splitDayId, name) {
        const previous = daysOf(splitId).find((day) => day.id === splitDayId)?.name
        const rename = (to: string) => (days: SplitDay[]) =>
          days.map((day) => (day.id === splitDayId ? { ...day, name: to } : day))
        updateDays(splitId, rename(name.trim()))
        const result = await attempt(() => repository.renameSplitDay(splitDayId, name))
        if (!result.ok && previous !== undefined) updateDays(splitId, rename(previous))
        return result
      },

      async removeSplitDay(splitId, splitDayId) {
        const removed = daysOf(splitId).find((day) => day.id === splitDayId)
        updateDays(splitId, (days) => days.filter((day) => day.id !== splitDayId))
        const result = await attempt(() => repository.deleteSplitDay(splitDayId))
        if (!result.ok && removed) updateDays(splitId, (days) => [...days, removed].sort(byPosition))
        return result
      },

      async moveSplitDay(splitId, splitDayId, offset) {
        const days = daysOf(splitId)
        const from = days.findIndex((day) => day.id === splitDayId)
        const to = from + offset
        if (from < 0 || to < 0 || to >= days.length) return { ok: true }
        const order = days.map((day) => day.id)
        order.splice(to, 0, ...order.splice(from, 1))
        const previousPositions = new Map(days.map((day) => [day.id, day.position]))

        // Positions are rewritten 0..n−1, matching what the repository saves.
        updateDays(splitId, (current) =>
          current
            .map((day) => (order.includes(day.id) ? { ...day, position: order.indexOf(day.id) } : day))
            .sort(byPosition),
        )
        const result = await attempt(() => repository.reorderSplitDays(splitId, order))
        if (!result.ok) {
          updateDays(splitId, (current) =>
            current
              .map((day) => ({ ...day, position: previousPositions.get(day.id) ?? day.position }))
              .sort(byPosition),
          )
        }
        return result
      },
    }
  }, [repository, update, updateDays])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { ...state, ...actions }
}
