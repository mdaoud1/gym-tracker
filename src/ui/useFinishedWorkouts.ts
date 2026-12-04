import { useCallback, useEffect, useState } from 'react'
import type { WorkoutRepository } from '../data/index.ts'
import type { FinishedWorkoutRef } from '../domain/index.ts'

export type FinishedWorkouts =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; refs: FinishedWorkoutRef[] }

/** Loads the signed-in user's finished workouts (as rotation refs) once, with a retry on failure. */
export function useFinishedWorkouts(repository: WorkoutRepository): FinishedWorkouts {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; refs: FinishedWorkoutRef[] }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    repository
      .listFinished()
      .then((refs) => active && setState({ status: 'ready', refs }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  return state.status === 'error' ? { status: 'error', retry } : state
}
