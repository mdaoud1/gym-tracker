import { useCallback, useEffect, useState } from 'react'
import type { BodyWeight, BodyWeightRepository, DeleteBodyWeightResult, SaveBodyWeightResult } from '../data/index.ts'
import { withBodyWeightSaved } from '../domain/index.ts'

export type BodyWeights =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready'
      /** In no particular order; the screen sorts what it shows. */
      entries: BodyWeight[]
      /** Logs a weight for a date (replacing that date's entry) and updates `entries` in place on success. */
      save: (measuredOn: string, weightLb: number) => Promise<SaveBodyWeightResult>
      /** Deletes an entry and removes it from `entries` on success. */
      remove: (id: string) => Promise<DeleteBodyWeightResult>
    }

/** Loads the signed-in user's body weights, with a retry on failure, saves new ones and deletes them. */
export function useBodyWeights(repository: BodyWeightRepository): BodyWeights {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; entries: BodyWeight[] }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    repository
      .list()
      .then((entries) => active && setState({ status: 'ready', entries }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  const save = useCallback(
    async (measuredOn: string, weightLb: number) => {
      const result = await repository.save(measuredOn, weightLb)
      if (result.ok) {
        const saved = result.entry
        setState((current) =>
          current.status === 'ready'
            ? { status: 'ready', entries: withBodyWeightSaved(current.entries, saved) }
            : current,
        )
      }
      return result
    },
    [repository],
  )

  const remove = useCallback(
    async (id: string) => {
      const result = await repository.delete(id)
      if (result.ok) {
        setState((current) =>
          current.status === 'ready'
            ? { status: 'ready', entries: current.entries.filter((entry) => entry.id !== id) }
            : current,
        )
      }
      return result
    },
    [repository],
  )

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { status: 'ready', entries: state.entries, save, remove }
}
