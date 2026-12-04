import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Exercise, ExerciseRepository, ExerciseWriteResult } from '../data/index.ts'
import type { CustomExerciseInput } from '../domain/index.ts'

/** Custom exercise writes. Each one, once saved, also updates the loaded library in place. */
export type ExerciseLibraryActions = {
  createCustom(input: CustomExerciseInput): Promise<ExerciseWriteResult>
  updateCustom(id: string, input: CustomExerciseInput): Promise<ExerciseWriteResult>
  duplicate(builtInId: string): Promise<ExerciseWriteResult>
  archive(id: string): Promise<ExerciseWriteResult>
}

export type ExerciseLibrary =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | ({ status: 'ready'; exercises: Exercise[] } & ExerciseLibraryActions)

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; exercises: Exercise[] }

/** Loads the exercise library once for as long as the caller stays mounted (one signed-in session). */
export function useExerciseLibrary(repository: ExerciseRepository): ExerciseLibrary {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LoadState>({ status: 'loading' })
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

  const actions = useMemo<ExerciseLibraryActions>(() => {
    // Puts a saved exercise into the loaded library: replaces it by id, or adds it if new.
    const remember = async (pending: Promise<ExerciseWriteResult>) => {
      const result = await pending
      if (result.ok) {
        const saved = result.exercise
        setState((current) => {
          if (current.status !== 'ready') return current
          const others = current.exercises.filter((e) => e.id !== saved.id)
          return { status: 'ready', exercises: [...others, saved] }
        })
      }
      return result
    }
    return {
      createCustom: (input) => remember(repository.createCustom(input)),
      updateCustom: (id, input) => remember(repository.updateCustom(id, input)),
      duplicate: (builtInId) => remember(repository.duplicate(builtInId)),
      archive: (id) => remember(repository.archive(id)),
    }
  }, [repository])

  if (state.status === 'error') return { status: 'error', retry }
  if (state.status === 'ready') return { ...state, ...actions }
  return state
}
