import { useMemo } from 'react'
import type { WorkoutRepository } from '../data/index.ts'
import { prList, progressSeries, type HistorySet, type SetSummary } from '../domain/index.ts'
import { LineChartCard } from './LineChartCard.tsx'
import { shortDate } from './shortDate.ts'
import { useExerciseHistory } from './useExerciseHistory.ts'

/**
 * An exercise's records on its detail screen: loads that one exercise's full history (finished and
 * in-progress sets) when it mounts, so it's fresh each time the screen opens. Shows loading and
 * error-with-retry once, then every section that is built from the history.
 */
export function ExerciseRecords(props: {
  repository: WorkoutRepository
  exerciseId: string
  isCompound: boolean
}) {
  const exerciseIds = useMemo(() => [props.exerciseId], [props.exerciseId])
  const history = useExerciseHistory(props.repository, exerciseIds)

  if (history.status === 'loading') return <p className="text-zinc-400">Loading your history…</p>
  if (history.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-red-400">
          Couldn't load your history on this exercise. Check your connection and try again.
        </p>
        <button type="button" onClick={history.retry} className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold">
          Retry
        </button>
      </div>
    )
  }
  const sets = history.byExercise[props.exerciseId] ?? []
  return (
    <div className="flex flex-col gap-6">
      <PrListSection history={sets} isCompound={props.isCompound} />
      <ProgressSection history={sets} />
    </div>
  )
}

/** Top set per finished workout over time. */
function ProgressSection({ history }: { history: readonly HistorySet[] }) {
  const points = progressSeries(history).map((point) => ({
    ...point,
    id: point.workoutId,
    x: Date.parse(point.workoutStartedAt),
    y: point.weightLb,
  }))
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Progress</h2>
      <LineChartCard
        points={points}
        formatX={(x) => shortDate(new Date(x).toISOString())}
        formatY={(y) => `${y}`}
        renderReadout={(point) => (
          <>
            <span className="font-semibold">
              {point.weightLb} lb × {point.reps}
            </span>{' '}
            <span className="text-zinc-400">· {shortDate(point.workoutStartedAt)}</span>
          </>
        )}
        emptyText="No finished workouts with this exercise yet. Finish one and your top sets chart here."
        ariaLabel="Top set per workout over time, in lb"
      />
    </section>
  )
}

/** Current best per PR type, plus the dated 1RM history on compound exercises. */
function PrListSection({ history, isCompound }: { history: readonly HistorySet[]; isCompound: boolean }) {
  const prs = prList(history, isCompound)
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">PRs</h2>
      {prs.heaviest === null ? (
        <p className="text-zinc-400">No working sets yet. Log one and your PRs show up here.</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-zinc-400">Heaviest</dt>
          <dd>
            <WeightReps set={prs.heaviest} /> <DateNote set={prs.heaviest} />
          </dd>
          <dt className="text-zinc-400">1RM</dt>
          <dd>
            {prs.oneRepMax ? (
              <>
                {prs.oneRepMax.weightLb} lb <DateNote set={prs.oneRepMax} />
              </>
            ) : (
              <span className="text-zinc-500">No singles yet</span>
            )}
          </dd>
          <dt className="text-zinc-400">Most reps</dt>
          <dd>
            {prs.mostReps.length === 0 ? (
              <span className="text-zinc-500">None yet</span>
            ) : (
              <ul className="flex flex-col gap-1">
                {prs.mostReps.map((set) => (
                  <li key={set.weightLb}>
                    <WeightReps set={set} /> <DateNote set={set} />
                  </li>
                ))}
              </ul>
            )}
          </dd>
          {prs.oneRepMaxHistory.length > 0 && (
            <>
              <dt className="text-zinc-400">1RM history</dt>
              <dd>
                <ul className="flex flex-col gap-1">
                  {prs.oneRepMaxHistory.map((set, i) => (
                    <li key={i}>
                      {set.weightLb} lb <DateNote set={set} />
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
        </dl>
      )}
    </section>
  )
}

function WeightReps({ set }: { set: SetSummary }) {
  return (
    <span className="font-semibold">
      {set.weightLb} lb × {set.reps}
    </span>
  )
}

function DateNote({ set }: { set: SetSummary }) {
  return <span className="text-zinc-400">· {shortDate(set.completedAt)}</span>
}
