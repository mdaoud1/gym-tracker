import { useCallback, useEffect, useState } from 'react'
import type { WorkoutRepository } from '../data/index.ts'
import type { FinishedWorkoutRef } from '../domain/index.ts'

export type FinishedWorkouts =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready'
      refs: FinishedWorkoutRef[]
      /** Loads them again (after Finish), keeping the current refs on screen meanwhile. */
      refresh: () => void
    }

/** Loads the signed-in user's finished workouts (as rotation refs), with a retry on failure. */
export function useFinishedWorkouts(repository: WorkoutRepository): FinishedWorkouts {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; refs: FinishedWorkoutRef[] }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    // A refresh keeps the loaded refs on screen until the new ones arrive.
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }))
    repository
      .listFinished()
      .then((refs) => active && setState({ status: 'ready', refs }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { status: 'ready', refs: state.refs, refresh: retry }
}
