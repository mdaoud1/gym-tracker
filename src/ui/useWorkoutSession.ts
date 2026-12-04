import { useEffect, useState, useSyncExternalStore } from 'react'
import { createWorkoutSessions, type Workout, type WorkoutRepository, type WorkoutSessions } from '../data/index.ts'
import { deviceClock } from './deviceClock.ts'

const browserScheduler = {
  setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
  clearTimeout: (handle: unknown) => window.clearTimeout(handle as number),
}

// The open sessions per repository (one in the app): at most one session per workout.
const openSessions = new WeakMap<WorkoutRepository, WorkoutSessions>()

function sessionsFor(repository: WorkoutRepository): WorkoutSessions {
  let sessions = openSessions.get(repository)
  if (!sessions) {
    sessions = createWorkoutSessions({
      repository,
      now: deviceClock,
      scheduler: browserScheduler,
      newId: () => crypto.randomUUID(),
    })
    openSessions.set(repository, sessions)
  }
  return sessions
}

/**
 * The session for a loaded workout and its live state. The session is opened from the first `workout`
 * passed: render the caller with `key={workout.id}` so another workout gets its own session. On unmount
 * the session is closed: writes still pending keep saving in the background, and reopening the workout
 * meanwhile returns that same session (see `createWorkoutSessions`).
 */
export function useWorkoutSession(repository: WorkoutRepository, workout: Workout) {
  const [session, setSession] = useState(() => sessionsFor(repository).open(workout))
  useEffect(() => {
    const sessions = sessionsFor(repository)
    // The same session, unless a development remount closed and forgot it in between.
    const current = sessions.open(workout)
    setSession(current)
    return () => sessions.close(current)
    // `workout` is left out on purpose: it is fixed for this component's life (`key={workout.id}`).
  }, [repository])
  const state = useSyncExternalStore(session.subscribe, session.getState)
  return { session, state }
}
