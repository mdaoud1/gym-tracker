import { useMemo, useState } from 'react'
import { workoutRepository, type Exercise, type Split, type SplitDay, type WorkoutWriteError } from '../data/index.ts'
import { todayPlan, type TodayPlan } from '../domain/index.ts'
import type { FinishedWorkouts } from './useFinishedWorkouts.ts'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitsState } from './useSplits.ts'
import type { WorkoutInProgress } from './useWorkoutInProgress.ts'
import { WorkoutScreen } from './WorkoutScreen.tsx'

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

/** What Today shows once splits and finished workouts have loaded. */
type Plan = TodayPlan<Split, SplitDay>

export function TodayScreen({
  splits,
  finished,
  library,
  workout,
  onOpenSplits,
  onWorkoutFinished,
}: {
  splits: SplitsState
  finished: FinishedWorkouts
  library: ExerciseLibrary
  workout: WorkoutInProgress
  onOpenSplits: () => void
  /** A workout was finished here (History reloads). */
  onWorkoutFinished: () => void
}) {
  function retry() {
    if (splits.status === 'error') splits.retry()
    if (finished.status === 'error') finished.retry()
    if (workout.status === 'error') workout.retry()
  }

  // A workout in progress replaces the Start state.
  if (workout.status === 'ready' && workout.workout) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <WorkoutScreen
          key={workout.workout.id}
          workout={workout.workout}
          repository={workoutRepository}
          library={library}
          onDiscarded={workout.discarded}
          onFinished={() => {
            workout.finished()
            // Today moves on to the next split day.
            if (finished.status === 'ready') finished.refresh()
            else if (finished.status === 'error') finished.retry()
            onWorkoutFinished()
          }}
        />
      </div>
    )
  }
  const start = workout.status === 'ready' ? workout.start : null

  // Splits are shared with the Splits tab, so edits there show here at once.
  const plan: Plan | null =
    splits.status === 'ready' && finished.status === 'ready' ? todayPlan<SplitDay, Split>(splits.splits, finished.refs) : null

  return (
    <div className="flex flex-col gap-4 p-4">
      {splits.status === 'error' || finished.status === 'error' || workout.status === 'error' ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load your next split day. Check your connection and try again.
          </p>
          <button type="button" onClick={retry} className={`${button} bg-zinc-800`}>
            Retry
          </button>
        </div>
      ) : plan === null || start === null ? (
        <p className="text-zinc-400">Loading…</p>
      ) : plan.kind === 'next' ? (
        <>
          <NextSplitDay split={plan.split} day={plan.day} library={library} />
          <StartButtons day={plan.day} onStart={start} />
        </>
      ) : (
        <>
          <EmptyPlan plan={plan} onOpenSplits={onOpenSplits} />
          <StartButtons day={null} onStart={start} />
        </>
      )}
    </div>
  )
}

function EmptyPlan({ plan, onOpenSplits }: { plan: Exclude<Plan, { kind: 'next' }>; onOpenSplits: () => void }) {
  const message =
    plan.kind === 'no-splits'
      ? "You don't have any splits yet. Create one to see your next split day here."
      : plan.kind === 'no-active-split'
        ? 'No split is active. Mark one active to see your next split day here.'
        : `“${plan.split.name}” has no split days yet. Add some to see your next split day here.`
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-zinc-400">{message}</p>
      <button type="button" onClick={onOpenSplits} className={`${button} bg-emerald-600 text-white`}>
        Go to Splits
      </button>
    </div>
  )
}

function NextSplitDay({ split, day, library }: { split: Split; day: SplitDay; library: ExerciseLibrary }) {
  // The loaded library knows about renames and archiving done since the splits loaded.
  const exercisesById = useMemo(
    () => new Map<string, Exercise>(library.status === 'ready' ? library.exercises.map((exercise) => [exercise.id, exercise]) : []),
    [library],
  )

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h1 className="text-2xl font-bold">Today</h1>
        <p className="text-sm text-zinc-400">
          {/* The list's days come ordered by position, so the index is the day's place in the rotation. */}
          {split.name} · Day {split.days.findIndex((d) => d.id === day.id) + 1} of {split.days.length}
        </p>
        <h2 className="mt-2 text-xl font-semibold">{day.name}</h2>
      </div>
      {day.exercises.length === 0 ? (
        <p className="text-zinc-400">No exercises on this split day yet. Add them in Splits.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {day.exercises.map((item) => {
            const exercise = exercisesById.get(item.exerciseId)
            const name = exercise?.name ?? item.exerciseName
            const archived = exercise ? exercise.archivedAt !== null : item.exerciseArchived
            return (
              <li key={item.id} className="flex items-center gap-2 rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-800">
                <p className={`min-w-0 flex-1 truncate font-medium ${archived ? 'text-zinc-400' : ''}`}>{name}</p>
                {archived && (
                  <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
                )}
                <span className="shrink-0 text-sm text-zinc-400 tabular-nums">
                  {item.targetSets} × {item.targetReps}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

const START_ERROR_TEXT: Record<WorkoutWriteError, string> = {
  'invalid-input': "Couldn't start the workout.",
  'not-found': 'That split day no longer exists.',
  conflict: 'A workout is already in progress.',
  'not-signed-in': 'You are signed out. Sign in again.',
  unknown: "Couldn't start the workout. Check your connection and try again.",
}

/** "Start {split day}" when there is a next split day, and "Start empty workout" in every state. */
function StartButtons({
  day,
  onStart,
}: {
  day: SplitDay | null
  onStart: (splitDayId: string | null) => Promise<WorkoutWriteError | null>
}) {
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<WorkoutWriteError | null>(null)

  async function start(splitDayId: string | null) {
    if (starting) return
    setStarting(true)
    setError(null)
    // On success Today is replaced by the workout.
    const failure = await onStart(splitDayId)
    setStarting(false)
    setError(failure)
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {START_ERROR_TEXT[error]}
        </p>
      )}
      {day && (
        <button
          type="button"
          onClick={() => start(day.id)}
          disabled={starting}
          className={`${button} min-h-12 bg-emerald-600 text-base text-white`}
        >
          Start {day.name}
        </button>
      )}
      <button type="button" onClick={() => start(null)} disabled={starting} className={`${button} bg-zinc-800`}>
        Start empty workout
      </button>
    </div>
  )
}
