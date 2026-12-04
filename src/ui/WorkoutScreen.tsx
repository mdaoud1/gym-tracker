import { useState } from 'react'
import type { Workout, WorkoutWriteError } from '../data/index.ts'

const DISCARD_ERROR_TEXT: Record<WorkoutWriteError, string> = {
  'invalid-input': "Couldn't discard the workout.",
  'not-found': 'This workout no longer exists.',
  conflict: "Couldn't discard the workout.",
  'not-signed-in': 'You are signed out. Sign in again.',
  unknown: "Couldn't discard the workout. Check your connection and try again.",
}

/** The open workout: its exercises (with archived marker and target hint) and Discard. */
export function WorkoutScreen({
  workout,
  onDiscard,
}: {
  workout: Workout
  onDiscard: () => Promise<WorkoutWriteError | null>
}) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">{workout.splitDayName ?? 'Workout'}</h1>
      {workout.exercises.length === 0 ? (
        <p className="text-zinc-400">No exercises in this workout yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {workout.exercises.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-800">
              <p className={`min-w-0 flex-1 truncate font-medium ${item.exerciseArchived ? 'text-zinc-400' : ''}`}>
                {item.exerciseName}
              </p>
              {item.exerciseArchived && (
                <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
              )}
              {item.targetSets !== null && item.targetReps !== null && (
                <span className="shrink-0 text-sm text-zinc-400 tabular-nums">
                  Target {item.targetSets} × {item.targetReps}
                </span>
              )}
            </li>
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
