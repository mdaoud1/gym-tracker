import { useState } from 'react'
import { isNotSaved, type Workout, type WorkoutRepository, type WorkoutWriteError } from '../data/index.ts'
import type { Exercise } from '../data/index.ts'
import { ExerciseFormScreen, blankInput } from './ExerciseFormScreen.tsx'
import { ExercisePickerScreen } from './ExercisePickerScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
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
  library,
  onDiscard,
}: {
  workout: Workout
  repository: WorkoutRepository
  library: ExerciseLibrary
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
          {workout.exercises.map((item, index) => (
            <WorkoutExerciseCard
              key={item.id}
              item={item}
              history={historyLines(item.exerciseId)}
              onLogSet={(input) => session.logSet(item.id, input)}
              onEditSet={(setId, input) => session.editSet(setId, input)}
              onDeleteSet={(setId) => session.deleteSet(setId)}
              isNotSaved={(target) => isNotSaved(state, target)}
              onRetryNow={session.retryNow}
              isFirst={index === 0}
              isLast={index === workout.exercises.length - 1}
              onMove={(offset) => session.moveExercise(item.id, offset)}
              onRemove={() => session.removeExercise(item.id)}
            />
          ))}
        </ul>
      )}
      <AddExerciseControl
        library={library}
        targetName={workout.splitDayName ?? 'workout'}
        onAdd={(exercise) => session.addExercise(exercise)}
      />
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

const overlay =
  'fixed inset-0 overflow-y-auto overscroll-contain bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-zinc-100'

/**
 * "Add exercise": the shared exercise picker over the workout, and the custom exercise form over that.
 * A pick is added at once (the session saves it in the background), so the picker closes right away.
 */
function AddExerciseControl({
  library,
  targetName,
  onAdd,
}: {
  library: ExerciseLibrary
  targetName: string
  onAdd: (exercise: Exercise) => void
}) {
  const [picking, setPicking] = useState(false)
  // The custom exercise form, opened from the picker with the search text as its name.
  const [customName, setCustomName] = useState<string | null>(null)
  const showForm = picking && customName !== null && library.status === 'ready'

  function add(exercise: Exercise | undefined) {
    if (!exercise) return
    onAdd(exercise)
    setCustomName(null)
    setPicking(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCustomName(null)
          setPicking(true)
        }}
        className="min-h-11 self-start rounded-lg bg-zinc-800 px-5 font-semibold text-emerald-400"
      >
        + Add exercise
      </button>
      {picking && (
        <div inert={showForm} className={`${overlay} z-30`}>
          <ExercisePickerScreen
            library={library}
            splitDayName={targetName}
            adding={false}
            error={null}
            onPick={(exerciseId) =>
              add(library.status === 'ready' ? library.exercises.find((exercise) => exercise.id === exerciseId) : undefined)
            }
            onCreateCustom={setCustomName}
            onCancel={() => setPicking(false)}
          />
        </div>
      )}
      {showForm && (
        <div className={`${overlay} z-40`}>
          <ExerciseFormScreen
            title="New exercise"
            backLabel="Cancel"
            initial={blankInput(customName ?? '')}
            onSave={library.createCustom}
            onSaved={add}
            onCancel={() => setCustomName(null)}
          />
        </div>
      )}
    </>
  )
}
