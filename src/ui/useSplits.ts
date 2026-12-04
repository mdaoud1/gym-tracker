import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Split, SplitRepository, SplitWriteError } from '../data/index.ts'

/** What a split change returns to the screen: ok, or why it failed (the change has been undone). */
export type SplitChangeResult = { ok: true } | { ok: false; error: SplitWriteError }

export type SplitActions = {
  create(name: string): Promise<SplitChangeResult>
  rename(splitId: string, name: string): Promise<SplitChangeResult>
  remove(splitId: string): Promise<SplitChangeResult>
  setActive(splitId: string | null): Promise<SplitChangeResult>
}

export type SplitsState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready'; splits: Split[] } & SplitActions)

function byName(a: Split, b: Split): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id)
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

  // The latest rendered splits, so an action can note what to restore before it changes anything.
  const latest = useRef<Split[]>([])
  latest.current = state.status === 'ready' ? state.splits : []

  const actions = useMemo<SplitActions>(
    () => ({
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
    }),
    [repository, update],
  )

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { ...state, ...actions }
}
