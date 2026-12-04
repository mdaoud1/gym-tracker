import { useCallback, useEffect, useState } from 'react'
import type { Exercise, ExerciseRepository } from '../data/index.ts'

export type ExerciseLibrary =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; exercises: Exercise[] }

/** Loads the exercise library once for as long as the caller stays mounted (one signed-in session). */
export function useExerciseLibrary(repository: ExerciseRepository): ExerciseLibrary {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; exercises: Exercise[] }>(
    { status: 'loading' },
  )
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    repository
      .list()
      .then((exercises) => active && setState({ status: 'ready', exercises }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, attempt])

  return state.status === 'error' ? { status: 'error', retry } : state
}
