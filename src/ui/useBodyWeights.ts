import { useCallback, useEffect, useState } from 'react'
import type { BodyWeight, BodyWeightRepository, SaveBodyWeightResult } from '../data/index.ts'

export type BodyWeights =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready'
      /** In no particular order; the screen sorts what it shows. */
      entries: BodyWeight[]
      /** Logs a weight for a date (replacing that date's entry) and updates `entries` in place on success. */
      save: (measuredOn: string, weightLb: number) => Promise<SaveBodyWeightResult>
    }

/** Loads the signed-in user's body weights, with a retry on failure, and saves new ones. */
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
            ? { status: 'ready', entries: [...current.entries.filter((entry) => entry.measuredOn !== saved.measuredOn), saved] }
            : current,
        )
      }
      return result
    },
    [repository],
  )

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { status: 'ready', entries: state.entries, save }
}
