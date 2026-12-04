import { useCallback, useEffect, useState } from 'react'
import type { WorkoutRepository } from '../data/index.ts'
import type { HistorySet } from '../domain/index.ts'

export type ExerciseHistory =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; byExercise: Record<string, HistorySet[]> }

/**
 * Loads the logged sets of these exercises, keyed by exercise id. Reloads when the set of ids changes
 * (an exercise was added), keeping the previous history on screen until the new one arrives.
 */
export function useExerciseHistory(repository: WorkoutRepository, exerciseIds: readonly string[]): ExerciseHistory {
  const key = [...new Set(exerciseIds)].sort().join(',')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'ready'; byExercise: Record<string, HistorySet[]> }
  >({ status: 'loading' })
  const retry = useCallback(() => setLoadAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    repository
      .exerciseHistory(key === '' ? [] : key.split(','))
      .then((byExercise) => active && setState({ status: 'ready', byExercise }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, key, loadAttempt])

  return state.status === 'error' ? { status: 'error', retry } : state
}
