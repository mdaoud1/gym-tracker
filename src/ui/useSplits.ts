import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Split, SplitDay, SplitDayExercise, SplitRepository, SplitWriteError } from '../data/index.ts'
import type { SplitTargets } from '../domain/index.ts'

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
  /** Adds an exercise at the end of a split day with the default targets. */
  addSplitDayExercise(splitId: string, splitDayId: string, exerciseId: string): Promise<SplitChangeResult>
  updateSplitDayExerciseTargets(
    splitId: string,
    splitDayId: string,
    splitDayExerciseId: string,
    targets: SplitTargets,
  ): Promise<SplitChangeResult>
  removeSplitDayExercise(splitId: string, splitDayId: string, splitDayExerciseId: string): Promise<SplitChangeResult>
  /** Moves an exercise one place earlier (-1) or later (+1) on its split day. */
  moveSplitDayExercise(
    splitId: string,
    splitDayId: string,
    splitDayExerciseId: string,
    offset: -1 | 1,
  ): Promise<SplitChangeResult>
}

export type SplitsState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready'; splits: Split[] } & SplitActions)

function byName(a: Split, b: Split): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id)
}

function byPosition(a: { id: string; position: number }, b: { id: string; position: number }): number {
  return a.position - b.position || a.id.localeCompare(b.id)
}

/**
 * Moves the item `offset` places in a list sorted by position, renumbering positions 0..n−1 as the
 * repository saves them. Returns the new id order and a way to put the old positions back, or null
 * when the item can't move that way.
 */
function moved<T extends { id: string; position: number }>(items: T[], id: string, offset: -1 | 1) {
  const from = items.findIndex((item) => item.id === id)
  const to = from + offset
  if (from < 0 || to < 0 || to >= items.length) return null
  const order = items.map((item) => item.id)
  order.splice(to, 0, ...order.splice(from, 1))
  const previousPositions = new Map(items.map((item) => [item.id, item.position]))
  return {
    order,
    apply: (current: T[]) =>
      current.map((item) => (order.includes(item.id) ? { ...item, position: order.indexOf(item.id) } : item)).sort(byPosition),
    restore: (current: T[]) =>
      current.map((item) => ({ ...item, position: previousPositions.get(item.id) ?? item.position })).sort(byPosition),
  }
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

  const updateExercises = useCallback(
    (splitId: string, splitDayId: string, change: (items: SplitDayExercise[]) => SplitDayExercise[]) =>
      updateDays(splitId, (days) =>
        days.map((day) => (day.id === splitDayId ? { ...day, exercises: change(day.exercises) } : day)),
      ),
    [updateDays],
  )

  // The latest rendered splits, so an action can note what to restore before it changes anything.
  const latest = useRef<Split[]>([])
  latest.current = state.status === 'ready' ? state.splits : []

  const actions = useMemo<SplitActions>(() => {
    const daysOf = (splitId: string) => latest.current.find((split) => split.id === splitId)?.days ?? []
    const exercisesOf = (splitId: string, splitDayId: string) =>
      daysOf(splitId).find((day) => day.id === splitDayId)?.exercises ?? []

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
        const move = moved(daysOf(splitId), splitDayId, offset)
        if (!move) return { ok: true }
        updateDays(splitId, move.apply)
        const result = await attempt(() => repository.reorderSplitDays(splitId, move.order))
        if (!result.ok) updateDays(splitId, move.restore)
        return result
      },

      async addSplitDayExercise(splitId, splitDayId, exerciseId) {
        const result = await attempt(() => repository.addSplitDayExercise(splitDayId, exerciseId))
        if (result.ok) updateExercises(splitId, splitDayId, (items) => [...items, result.splitDayExercise].sort(byPosition))
        return result.ok ? { ok: true } : result
      },

      async updateSplitDayExerciseTargets(splitId, splitDayId, splitDayExerciseId, targets) {
        const item = exercisesOf(splitId, splitDayId).find((entry) => entry.id === splitDayExerciseId)
        const setTargets = (to: SplitTargets) => (items: SplitDayExercise[]) =>
          items.map((entry) => (entry.id === splitDayExerciseId ? { ...entry, ...to } : entry))
        updateExercises(splitId, splitDayId, setTargets(targets))
        const result = await attempt(() => repository.updateSplitDayExerciseTargets(splitDayExerciseId, targets))
        if (!result.ok && item) {
          updateExercises(splitId, splitDayId, setTargets({ targetSets: item.targetSets, targetReps: item.targetReps }))
        }
        return result
      },

      async removeSplitDayExercise(splitId, splitDayId, splitDayExerciseId) {
        const removed = exercisesOf(splitId, splitDayId).find((entry) => entry.id === splitDayExerciseId)
        updateExercises(splitId, splitDayId, (items) => items.filter((entry) => entry.id !== splitDayExerciseId))
        const result = await attempt(() => repository.removeSplitDayExercise(splitDayExerciseId))
        if (!result.ok && removed) updateExercises(splitId, splitDayId, (items) => [...items, removed].sort(byPosition))
        return result
      },

      async moveSplitDayExercise(splitId, splitDayId, splitDayExerciseId, offset) {
        const move = moved(exercisesOf(splitId, splitDayId), splitDayExerciseId, offset)
        if (!move) return { ok: true }
        updateExercises(splitId, splitDayId, move.apply)
        const result = await attempt(() => repository.reorderSplitDayExercises(splitDayId, move.order))
        if (!result.ok) updateExercises(splitId, splitDayId, move.restore)
        return result
      },
    }
  }, [repository, update, updateDays, updateExercises])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { ...state, ...actions }
}
