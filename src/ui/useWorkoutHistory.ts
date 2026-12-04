import { useCallback, useEffect, useState } from 'react'
import type { FinishedWorkoutSummary, WorkoutRepository } from '../data/index.ts'

export type WorkoutHistory =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready'
      summaries: FinishedWorkoutSummary[]
      /** Loads them again (after Finish or an edit), keeping the current list on screen meanwhile. */
      refresh: () => void
    }

/** Loads the signed-in user's finished workouts for History, newest first, with a retry on failure. */
export function useWorkoutHistory(repository: WorkoutRepository): WorkoutHistory {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'ready'; summaries: FinishedWorkoutSummary[] }
  >({ status: 'loading' })
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }))
    repository
      .listFinishedSummaries()
      .then((summaries) => active && setState({ status: 'ready', summaries }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { status: 'ready', summaries: state.summaries, refresh: retry }
}
