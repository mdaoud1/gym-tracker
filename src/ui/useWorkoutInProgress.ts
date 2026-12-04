import { useCallback, useEffect, useState } from 'react'
import type { Workout, WorkoutRepository, WorkoutWriteError } from '../data/index.ts'

export type WorkoutInProgress =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | {
      status: 'ready'
      /** The in-progress workout, or null when none. */
      workout: Workout | null
      /** Starts a workout now (device clock) from a split day or empty, then loads it. */
      start: (splitDayId: string | null) => Promise<WorkoutWriteError | null>
      /** Deletes the in-progress workout. */
      discard: () => Promise<WorkoutWriteError | null>
      /** The in-progress workout was finished (saved by its session): none is in progress now. */
      finished: () => void
    }

/** Loads the signed-in user's in-progress workout, so it comes back after the app is reloaded. */
export function useWorkoutInProgress(repository: WorkoutRepository): WorkoutInProgress {
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; workout: Workout | null }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    repository
      .getInProgress()
      .then((workout) => active && setState({ status: 'ready', workout }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, loadAttempt])

  const start = useCallback(
    async (splitDayId: string | null) => {
      const result = await repository.start(splitDayId, new Date().toISOString())
      // A workout already in progress (started on another device): load and show that one.
      if (result.ok || result.error === 'conflict') {
        retry()
        return null
      }
      return result.error
    },
    [repository, retry],
  )

  const workoutId = state.status === 'ready' ? state.workout?.id : undefined
  const discard = useCallback(async () => {
    if (!workoutId) return null
    const result = await repository.discard(workoutId)
    // not-found: already gone (discarded elsewhere or finished); reload either way.
    if (result.ok || result.error === 'not-found') {
      retry()
      return null
    }
    return result.error
  }, [repository, retry, workoutId])

  const finished = useCallback(() => setState({ status: 'ready', workout: null }), [])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'loading') return state
  return { status: 'ready', workout: state.workout, start, discard, finished }
}
