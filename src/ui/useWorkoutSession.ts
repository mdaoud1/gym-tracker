import { useEffect, useReducer, useSyncExternalStore } from 'react'
import { createWorkoutSessions, type Workout, type WorkoutRepository, type WorkoutSessions } from '../data/index.ts'
import { deviceClock } from './deviceClock.ts'
import { newUuid } from './newUuid.ts'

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
      newId: () => newUuid(),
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
  // Looked up on every render: the registry returns the open session, or a new one if the previous was
  // closed and forgotten (a development remount, a hot reload). Holding a session in state could keep a
  // disposed one, whose changes then throw, which made taps silently do nothing.
  const sessions = sessionsFor(repository)
  const session = sessions.open(workout)
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    // A development remount closes and forgets `session` between renders: render again to pick up the
    // replacement.
    if (sessions.open(workout) !== session) rerender()
    return () => sessions.close(session)
    // `workout` is left out on purpose: it is fixed for this component's life (`key={workout.id}`).
  }, [sessions, session])
  const state = useSyncExternalStore(session.subscribe, session.getState)
  return { session, state }
}
