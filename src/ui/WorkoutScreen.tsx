import { useState } from 'react'
import { isNotSaved, type Workout, type WorkoutRepository, type WorkoutWriteError } from '../data/index.ts'
import { heaviestEver, historyWithViewedWorkout, lastTime } from '../domain/index.ts'
import { NotSavedMarker, RejectionAlert, UnsavedBanner } from './saveStatus.tsx'
import { useExerciseHistory } from './useExerciseHistory.ts'
import { useWorkoutSession } from './useWorkoutSession.ts'
import { WorkoutExerciseCard, type ExerciseHistoryLines } from './WorkoutExerciseCard.tsx'
import { TimerHeader } from './TimerHeader.tsx'

const DISCARD_ERROR_TEXT: Record<WorkoutWriteError, string> = {
  'invalid-input': "Couldn't discard the workout.",
  'not-found': 'This workout no longer exists.',
  conflict: "Couldn't discard the workout.",
  'not-signed-in': 'You are signed out. Sign in again.',
  unknown: "Couldn't discard the workout. Check your connection and try again.",
}

/**
 * The open workout: its exercises with set logging, and Discard. Render with `key={workout.id}`: the
 * workout session is created from the first `workout` passed.
 */
export function WorkoutScreen({
  workout: loaded,
  repository,
  onDiscard,
}: {
  workout: Workout
  repository: WorkoutRepository
  onDiscard: () => Promise<WorkoutWriteError | null>
}) {
  const { session, state } = useWorkoutSession(repository, loaded)
  const { workout } = state
  const history = useExerciseHistory(
    repository,
    workout.exercises.map((item) => item.exerciseId),
  )
  /** Last time and Heaviest ever from the loaded history plus this workout's current sets; null until loaded. */
  function historyLines(exerciseId: string): ExerciseHistoryLines | null {
    const loaded = history.status === 'ready' ? history.byExercise[exerciseId] : undefined
    if (loaded === undefined) return null
    const merged = historyWithViewedWorkout(loaded, workout, exerciseId)
    return { lastTime: lastTime(merged, workout), heaviestEver: heaviestEver(merged) }
  }
  return (
    <section className="flex flex-col gap-3">
      {state.hasUnsaved && <UnsavedBanner />}
      {state.rejection && <RejectionAlert rejection={state.rejection} onDismiss={session.dismissRejection} />}
      <h1 className="text-2xl font-bold">{workout.splitDayName ?? 'Workout'}</h1>
      <TimerHeader timer={workout.timer} onToggle={workout.endedAt === null ? () => session.toggleTimer() : null} />
      {isNotSaved(state, { kind: 'timer' }) && (
        <div className="flex justify-end">
          <NotSavedMarker onRetryNow={session.retryNow} />
        </div>
      )}
      {history.status === 'error' && (
        <p role="alert" className="text-sm text-red-400">
          Couldn't load Last time and Heaviest ever.{' '}
          <button type="button" onClick={history.retry} className="font-semibold underline">
            Retry
          </button>
        </p>
      )}
      {workout.exercises.length === 0 ? (
        <p className="text-zinc-400">No exercises in this workout yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {workout.exercises.map((item) => (
            <WorkoutExerciseCard
              key={item.id}
              item={item}
              history={historyLines(item.exerciseId)}
              onLogSet={(input) => session.logSet(item.id, input)}
              isNotSaved={(target) => isNotSaved(state, target)}
              onRetryNow={session.retryNow}
            />
          ))}
        </ul>
      )}
      {workout.endedAt === null && <DiscardControl onDiscard={onDiscard} />}
    </section>
  )
}

/** Discard with an inline confirmation step. A failure shows inline and allows a retry. */
function DiscardControl({ onDiscard }: { onDiscard: () => Promise<WorkoutWriteError | null> }) {
  const [confirming, setConfirming] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState<WorkoutWriteError | null>(null)

  async function confirmDiscard() {
    if (discarding) return
    setDiscarding(true)
    setError(null)
    const failure = await onDiscard()
    // On success this screen is replaced by Today's Start state.
    setDiscarding(false)
    setError(failure)
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-4 min-h-11 self-start rounded-lg bg-zinc-800 px-5 font-semibold text-red-400"
      >
        Discard workout
      </button>
    )
  }
  return (
    <div role="alertdialog" aria-label="Discard workout" className="mt-4 flex flex-col gap-3 rounded-lg bg-zinc-900 p-4">
      <p>Discard this workout? Its exercises and sets are deleted. This can't be undone.</p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {DISCARD_ERROR_TEXT[error]}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setConfirming(false)
            setError(null)
          }}
          disabled={discarding}
          className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-5 font-semibold"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={confirmDiscard}
          disabled={discarding}
          className="min-h-11 flex-1 rounded-lg bg-red-500 px-5 font-semibold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
        >
          {discarding ? 'Discarding…' : 'Discard'}
        </button>
      </div>
    </div>
  )
}
