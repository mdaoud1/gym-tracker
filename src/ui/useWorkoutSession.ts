import { useState, useSyncExternalStore } from 'react'
import { createWorkoutSession, type Workout, type WorkoutRepository } from '../data/index.ts'

const browserScheduler = {
  setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
  clearTimeout: (handle: unknown) => window.clearTimeout(handle as number),
}

/**
 * The session for a loaded workout and its live state. The session is created once from the first
 * `workout` passed: render the caller with `key={workout.id}` so another workout gets a new session.
 */
export function useWorkoutSession(repository: WorkoutRepository, workout: Workout) {
  const [session] = useState(() =>
    createWorkoutSession(workout, {
      repository,
      now: () => new Date(),
      scheduler: browserScheduler,
      newId: () => crypto.randomUUID(),
    }),
  )
  const state = useSyncExternalStore(session.subscribe, session.getState)
  return { session, state }
}
