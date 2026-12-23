import { useState } from 'react'
import { workoutRepository, type FinishedWorkoutSummary, type Workout } from '../data/index.ts'
import { formatDuration } from '../domain/index.ts'
import { EmptyState } from './EmptyState.tsx'
import { LoadError } from './LoadError.tsx'
import { Loading } from './Loading.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitsState } from './useSplits.ts'
import type { WorkoutHistory } from './useWorkoutHistory.ts'
import { WorkoutScreen } from './WorkoutScreen.tsx'

/** Finished workouts newest first; tapping one opens it in the workout screen in finished mode. */
export function HistoryScreen({
  history,
  library,
  splits,
  onWorkoutDeleted,
}: {
  history: WorkoutHistory
  library: ExerciseLibrary
  splits: SplitsState
  /** A finished workout was deleted from History. */
  onWorkoutDeleted: () => void
}) {
  const [open, setOpen] = useState<
    { status: 'loading'; id: string } | { status: 'error'; id: string } | { status: 'ready'; workout: Workout } | null
  >(null)

  async function openWorkout(id: string) {
    setOpen({ status: 'loading', id })
    try {
      const workout = await workoutRepository.get(id)
      setOpen((current) =>
        current?.status === 'loading' && current.id === id
          ? workout
            ? { status: 'ready', workout }
            : { status: 'error', id }
          : current,
      )
    } catch {
      setOpen((current) => (current?.status === 'loading' && current.id === id ? { status: 'error', id } : current))
    }
  }

  function back() {
    setOpen(null)
    // Edits may have changed set counts.
    if (history.status === 'ready') history.refresh()
  }

  if (open?.status === 'ready') {
    return (
      <div className="flex flex-col gap-4 p-4">
        <button type="button" onClick={back} className="min-h-11 self-start font-semibold text-emerald-400">
          ‹ History
        </button>
        <WorkoutScreen
          key={open.workout.id}
          workout={open.workout}
          repository={workoutRepository}
          library={library}
          splits={splits}
          onDeleted={() => {
            back()
            onWorkoutDeleted()
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">History</h1>
      {open?.status === 'error' && (
        <p role="alert" className="text-sm text-red-400">
          Couldn't open that workout. Check your connection and try again.
        </p>
      )}
      {history.status === 'loading' && <Loading what="workouts" />}
      {history.status === 'error' && <LoadError what="your workouts" retry={history.retry} />}
      {history.status === 'ready' &&
        (history.summaries.length === 0 ? (
          <EmptyState message="No finished workouts yet. Finish one and it shows up here." />
        ) : (
          <ul className="flex flex-col gap-2">
            {history.summaries.map((summary) => (
              <li key={summary.id}>
                <SummaryRow
                  summary={summary}
                  opening={open?.status === 'loading' && open.id === summary.id}
                  onOpen={() => openWorkout(summary.id)}
                />
              </li>
            ))}
          </ul>
        ))}
    </div>
  )
}

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })

function SummaryRow({
  summary,
  opening,
  onOpen,
}: {
  summary: FinishedWorkoutSummary
  opening: boolean
  onOpen: () => void
}) {
  const sets = `${summary.workingSetCount} ${summary.workingSetCount === 1 ? 'set' : 'sets'}`
  const warmups =
    summary.warmupSetCount > 0 ? ` + ${summary.warmupSetCount} warm-up${summary.warmupSetCount === 1 ? '' : 's'}` : ''
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={opening}
      className="flex w-full min-w-0 flex-col items-start gap-1 rounded-lg bg-zinc-900 p-3 text-left ring-1 ring-zinc-800 active:bg-zinc-800 disabled:opacity-60"
    >
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="min-w-0 truncate font-semibold">{summary.splitDayName ?? 'Workout'}</span>
        <span className="shrink-0 text-sm text-zinc-400">{dateFormat.format(new Date(summary.startedAt))}</span>
      </span>
      <span className="text-sm text-zinc-400 tabular-nums">
        {opening ? 'Opening…' : `${formatDuration(summary.activeSeconds + summary.restSeconds)} · ${sets}${warmups}`}
      </span>
    </button>
  )
}
