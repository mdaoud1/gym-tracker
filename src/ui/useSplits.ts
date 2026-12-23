import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Split, SplitDay, SplitDayExercise, SplitRepository, SplitWriteError } from '../data/index.ts'
import { byName, byPosition, moveItem, validName, type SplitTargets, type WorkoutPlanItem } from '../domain/index.ts'
import { restoreRemoved, restoreRemovedSplit, undoActive, undoFields, undoMove } from './splitRollbacks.ts'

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
  moveSplitDay(splitId: string, splitDayId: string, offset: number): Promise<SplitChangeResult>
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
    offset: number,
  ): Promise<SplitChangeResult>
  /** Replaces a split day's exercises with a workout's, in the workout's order. Shows once saved. */
  replaceSplitDayExercises(
    splitId: string,
    splitDayId: string,
    exercises: readonly WorkoutPlanItem[],
  ): Promise<SplitChangeResult>
}

export type SplitsState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready'; splits: Split[] } & SplitActions)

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
 * if a save fails, that change alone is undone against the current state (other changes made
 * meanwhile are kept). A failed move after another move reloads the splits, as only the repository
 * then knows the saved order.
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

  /** Replaces the shown splits with the saved ones, without a loading state; keeps them if that fails. */
  const reload = useCallback(() => {
    repository
      .list()
      .then((splits) => update(() => splits))
      .catch(() => {})
  }, [repository, update])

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
        const attempted = validName(name) ?? name
        const renamed = (from: string, to: string) => (splits: Split[]) => {
          const next = undoFields(splits, splitId, { name: from }, { name: to })
          return next === splits ? splits : [...next].sort(byName)
        }
        if (previous !== undefined) update(renamed(previous, attempted))
        const result = await attempt(() => repository.rename(splitId, name))
        if (!result.ok && previous !== undefined) update(renamed(attempted, previous))
        return result
      },

      async remove(splitId) {
        const removed = latest.current.find((split) => split.id === splitId)
        update((splits) => splits.filter((split) => split.id !== splitId))
        const result = await attempt(() => repository.delete(splitId))
        if (!result.ok && removed) update((splits) => restoreRemovedSplit(splits, removed))
        return result
      },

      async setActive(splitId) {
        const previousActiveId = latest.current.find((split) => split.isActive)?.id ?? null
        update((splits) => splits.map((split) => ({ ...split, isActive: split.id === splitId })))
        const result = await attempt(() => repository.setActive(splitId))
        if (!result.ok) update((splits) => undoActive(splits, splitId, previousActiveId))
        return result
      },

      async addSplitDay(splitId, name) {
        const result = await attempt(() => repository.addSplitDay(splitId, name))
        if (result.ok) updateDays(splitId, (days) => [...days, result.splitDay].sort(byPosition))
        return result.ok ? { ok: true } : result
      },

      async renameSplitDay(splitId, splitDayId, name) {
        const previous = daysOf(splitId).find((day) => day.id === splitDayId)?.name
        const attempted = validName(name) ?? name
        if (previous !== undefined) updateDays(splitId, (days) => undoFields(days, splitDayId, { name: previous }, { name: attempted }))
        const result = await attempt(() => repository.renameSplitDay(splitDayId, name))
        if (!result.ok && previous !== undefined) {
          updateDays(splitId, (days) => undoFields(days, splitDayId, { name: attempted }, { name: previous }))
        }
        return result
      },

      async removeSplitDay(splitId, splitDayId) {
        const removed = daysOf(splitId).find((day) => day.id === splitDayId)
        updateDays(splitId, (days) => days.filter((day) => day.id !== splitDayId))
        const result = await attempt(() => repository.deleteSplitDay(splitDayId))
        if (!result.ok && removed) updateDays(splitId, (days) => restoreRemoved(days, removed))
        return result
      },

      async moveSplitDay(splitId, splitDayId, offset) {
        const previous = daysOf(splitId)
        const moved = moveItem(previous, splitDayId, offset)
        if (!moved) return { ok: true }
        const order = moved.map((day) => day.id)
        const positions = new Map(moved.map((day) => [day.id, day.position]))
        updateDays(splitId, (days) =>
          days.map((day) => ({ ...day, position: positions.get(day.id) ?? day.position })).sort(byPosition),
        )
        const result = await attempt(() => repository.reorderSplitDays(splitId, order))
        if (!result.ok) {
          if (undoMove(daysOf(splitId), order, previous) === null) reload()
          else updateDays(splitId, (days) => undoMove(days, order, previous) ?? days)
        }
        return result
      },

      async addSplitDayExercise(splitId, splitDayId, exerciseId) {
        const result = await attempt(() => repository.addSplitDayExercise(splitDayId, exerciseId))
        if (result.ok) updateExercises(splitId, splitDayId, (items) => [...items, result.splitDayExercise].sort(byPosition))
        return result.ok ? { ok: true } : result
      },

      async updateSplitDayExerciseTargets(splitId, splitDayId, splitDayExerciseId, targets) {
        const item = exercisesOf(splitId, splitDayId).find((entry) => entry.id === splitDayExerciseId)
        const previous: SplitTargets | undefined = item && { targetSets: item.targetSets, targetReps: item.targetReps }
        if (previous) updateExercises(splitId, splitDayId, (items) => undoFields(items, splitDayExerciseId, previous, targets))
        const result = await attempt(() => repository.updateSplitDayExerciseTargets(splitDayExerciseId, targets))
        if (!result.ok && previous) updateExercises(splitId, splitDayId, (items) => undoFields(items, splitDayExerciseId, targets, previous))
        return result
      },

      async removeSplitDayExercise(splitId, splitDayId, splitDayExerciseId) {
        const removed = exercisesOf(splitId, splitDayId).find((entry) => entry.id === splitDayExerciseId)
        updateExercises(splitId, splitDayId, (items) => items.filter((entry) => entry.id !== splitDayExerciseId))
        const result = await attempt(() => repository.removeSplitDayExercise(splitDayExerciseId))
        if (!result.ok && removed) updateExercises(splitId, splitDayId, (items) => restoreRemoved(items, removed))
        return result
      },

      async moveSplitDayExercise(splitId, splitDayId, splitDayExerciseId, offset) {
        const previous = exercisesOf(splitId, splitDayId)
        const moved = moveItem(previous, splitDayExerciseId, offset)
        if (!moved) return { ok: true }
        const order = moved.map((item) => item.id)
        const positions = new Map(moved.map((item) => [item.id, item.position]))
        updateExercises(splitId, splitDayId, (items) =>
          items.map((item) => ({ ...item, position: positions.get(item.id) ?? item.position })).sort(byPosition),
        )
        const result = await attempt(() => repository.reorderSplitDayExercises(splitDayId, order))
        if (!result.ok) {
          if (undoMove(exercisesOf(splitId, splitDayId), order, previous) === null) reload()
          else updateExercises(splitId, splitDayId, (items) => undoMove(items, order, previous) ?? items)
        }
        return result
      },

      async replaceSplitDayExercises(splitId, splitDayId, exercises) {
        const result = await attempt(() => repository.replaceSplitDayExercises(splitDayId, exercises))
        if (result.ok) updateExercises(splitId, splitDayId, () => result.exercises)
        // A failure may have saved part of it: show what the split day has now.
        else reload()
        return result.ok ? { ok: true } : result
      },
    }
  }, [repository, update, updateDays, updateExercises, reload])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { ...state, ...actions }
}
