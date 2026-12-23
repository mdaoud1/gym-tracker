import { useMemo, useState, type ReactNode } from 'react'
import {
  workoutRepository,
  type AuthRepository,
  type AuthSession,
  type ExportRepository,
  type Exercise,
  type Split,
  type SplitDay,
  type WorkoutWriteError,
} from '../data/index.ts'
import { todayPlan, type TodayPlan } from '../domain/index.ts'
import { AccountScreen } from './AccountScreen.tsx'
import type { ImportDeps } from './ImportScreen.tsx'
import { EmptyState } from './EmptyState.tsx'
import { LoadError } from './LoadError.tsx'
import { Loading } from './Loading.tsx'
import type { FinishedWorkouts } from './useFinishedWorkouts.ts'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitsState } from './useSplits.ts'
import type { WorkoutInProgress } from './useWorkoutInProgress.ts'
import { WorkoutScreen } from './WorkoutScreen.tsx'
import { scrollLayer } from './scrollLayer.ts'

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

/** What Today shows once splits and finished workouts have loaded. */
type Plan = TodayPlan<Split, SplitDay>

type TodayProps = {
  splits: SplitsState
  finished: FinishedWorkouts
  library: ExerciseLibrary
  workout: WorkoutInProgress
  onOpenSplits: () => void
  /** A workout was finished here (History reloads). */
  onWorkoutFinished: () => void
}

const layer = `${scrollLayer} bg-zinc-950`

/**
 * The Today tab's screen stack: Today (start or the workout in progress) with Account on top.
 * Today stays mounted in its own scroll area, so Back returns to it as it was and a workout keeps running.
 */
export function TodayScreen({
  session,
  auth,
  exports,
  importing,
  ...props
}: TodayProps & { session: AuthSession; auth: AuthRepository; exports: ExportRepository; importing: ImportDeps }) {
  const [accountOpen, setAccountOpen] = useState(false)
  const inWorkout = props.workout.status === 'ready' && props.workout.workout !== null

  const header = (
    <div className="flex items-center gap-3">
      {/* The workout shows its own title. */}
      {!inWorkout && <h1 className="min-w-0 flex-1 text-2xl font-bold">Today</h1>}
      <button
        type="button"
        onClick={() => setAccountOpen(true)}
        aria-label="Account"
        className="-mr-2 ml-auto flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-400 active:bg-zinc-800"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )

  return (
    <div className="absolute inset-0">
      <div inert={accountOpen} className={scrollLayer}>
        <TodayHome {...props} header={header} />
      </div>
      {accountOpen && (
        <div className={`${layer} z-10`}>
          <AccountScreen
            session={session}
            auth={auth}
            exports={exports}
            importing={{
              ...importing,
              onOpenHistory: () => {
                setAccountOpen(false)
                importing.onOpenHistory()
              },
            }}
            onBack={() => setAccountOpen(false)}
          />
        </div>
      )}
    </div>
  )
}

function TodayHome({
  header,
  splits,
  finished,
  library,
  workout,
  onOpenSplits,
  onWorkoutFinished,
}: TodayProps & { header: ReactNode }) {
  // A split day picked by hand replaces the suggestion until the suggestion itself changes
  // (a workout is finished) or the picked day leaves the split. Starting it moves the rotation on from it.
  const [picked, setPicked] = useState<{ suggestedId: string; dayId: string } | null>(null)

  function retry() {
    if (splits.status === 'error') splits.retry()
    if (finished.status === 'error') finished.retry()
    if (workout.status === 'error') workout.retry()
  }

  // A workout in progress replaces the Start state.
  if (workout.status === 'ready' && workout.workout) {
    return (
      <div className="flex flex-col gap-4 p-4">
        {header}
        <WorkoutScreen
          key={workout.workout.id}
          workout={workout.workout}
          repository={workoutRepository}
          library={library}
          splits={splits}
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
      {header}
      {splits.status === 'error' || finished.status === 'error' || workout.status === 'error' ? (
        <LoadError what="your next split day" retry={retry} />
      ) : plan === null || start === null ? (
        <Loading what="your next split day" />
      ) : plan.kind === 'next' ? (
        (() => {
          const pickedDay =
            picked?.suggestedId === plan.day.id ? plan.split.days.find((d) => d.id === picked.dayId) : undefined
          const day = pickedDay ?? plan.day
          return (
            <>
              <NextSplitDay
                split={plan.split}
                day={day}
                suggestedId={plan.day.id}
                onPick={(dayId) => setPicked(dayId === plan.day.id ? null : { suggestedId: plan.day.id, dayId })}
                library={library}
              />
              <StartButtons day={day} onStart={start} />
            </>
          )
        })()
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
  return <EmptyState message={message} action={{ label: 'Go to Splits', onClick: onOpenSplits }} />
}

function NextSplitDay({
  split,
  day,
  suggestedId,
  onPick,
  library,
}: {
  split: Split
  day: SplitDay
  /** The rotation's next split day; `day` differs when another was picked. */
  suggestedId: string
  onPick: (dayId: string) => void
  library: ExerciseLibrary
}) {
  // The loaded library knows about renames and archiving done since the splits loaded.
  const exercisesById = useMemo(
    () => new Map<string, Exercise>(library.status === 'ready' ? library.exercises.map((exercise) => [exercise.id, exercise]) : []),
    [library],
  )

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-sm text-zinc-400">
          {/* The list's days come ordered by position, so the index is the day's place in the rotation. */}
          {split.name} · Day {split.days.findIndex((d) => d.id === day.id) + 1} of {split.days.length}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 truncate text-xl font-semibold">{day.name}</h2>
          {split.days.length > 1 && (
            // A native select: one tap opens the iOS picker, a second picks the day.
            <label className="relative shrink-0">
              <span className={`${button} flex items-center bg-zinc-800 text-emerald-400`}>Switch day</span>
              <select
                aria-label="Switch split day"
                value={day.id}
                onChange={(event) => onPick(event.target.value)}
                className="absolute inset-0 opacity-0"
              >
                {split.days.map((d, index) => (
                  <option key={d.id} value={d.id}>
                    {index + 1}. {d.name}
                    {d.id === suggestedId ? ' (next)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {day.id !== suggestedId && (
          <button type="button" onClick={() => onPick(suggestedId)} className="min-h-11 text-sm text-zinc-400 underline">
            Back to next in rotation
          </button>
        )}
      </div>
      {day.exercises.length === 0 ? (
        <EmptyState message="No exercises on this split day yet. Add them in Splits." />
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
