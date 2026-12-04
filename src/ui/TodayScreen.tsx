import { useMemo, useState } from 'react'
import type { AuthRepository, AuthSession, Exercise, SignOutError, Split, SplitDay } from '../data/index.ts'
import { nextSplitDay, type FinishedWorkoutRef } from '../domain/index.ts'
import type { FinishedWorkouts } from './useFinishedWorkouts.ts'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitsState } from './useSplits.ts'

const errorMessages: Record<SignOutError, string> = {
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: 'Sign-out failed. Please try again.',
}

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

/** What Today shows once splits and finished workouts have loaded. */
type Plan =
  | { kind: 'no-splits' }
  | { kind: 'no-active-split' }
  | { kind: 'no-split-days'; split: Split }
  | { kind: 'next'; split: Split; day: SplitDay }

function planFor(splits: Split[], finished: FinishedWorkoutRef[]): Plan {
  if (splits.length === 0) return { kind: 'no-splits' }
  const split = splits.find((candidate) => candidate.isActive)
  if (!split) return { kind: 'no-active-split' }
  const next = nextSplitDay(split.days, finished)
  const day = next && split.days.find((candidate) => candidate.id === next.id)
  return day ? { kind: 'next', split, day } : { kind: 'no-split-days', split }
}

export function TodayScreen({
  session,
  auth,
  splits,
  finished,
  library,
  onOpenSplits,
}: {
  session: AuthSession
  auth: AuthRepository
  splits: SplitsState
  finished: FinishedWorkouts
  library: ExerciseLibrary
  onOpenSplits: () => void
}) {
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<SignOutError | null>(null)

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      // On success the session listener swaps this screen out.
      const result = await auth.signOut()
      if (!result.ok) setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSigningOut(false)
    }
  }

  function retry() {
    if (splits.status === 'error') splits.retry()
    if (finished.status === 'error') finished.retry()
  }

  // Splits are shared with the Splits tab, so edits there show here at once.
  const plan = splits.status === 'ready' && finished.status === 'ready' ? planFor(splits.splits, finished.refs) : null

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">Today</h1>
        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold disabled:opacity-60"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
          <span className="max-w-48 truncate text-xs text-zinc-500">{session.email}</span>
        </div>
      </header>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {errorMessages[error]}
        </p>
      )}
      {splits.status === 'error' || finished.status === 'error' ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load your next split day. Check your connection and try again.
          </p>
          <button type="button" onClick={retry} className={`${button} bg-zinc-800`}>
            Retry
          </button>
        </div>
      ) : plan === null ? (
        <p className="text-zinc-400">Loading…</p>
      ) : plan.kind === 'next' ? (
        <NextSplitDay split={plan.split} day={plan.day} library={library} />
      ) : (
        <EmptyPlan plan={plan} onOpenSplits={onOpenSplits} />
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
        <p className="text-sm text-zinc-400">{split.name}</p>
        <h2 className="text-xl font-semibold">{day.name}</h2>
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
