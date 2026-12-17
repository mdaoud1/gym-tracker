import { compareSetsEarliestFirst, compareWorkoutsEarliestFirst, epochMs } from './ordering.ts'
import type { HistorySet, LastTime, SetSummary, ViewedWorkout, WorkoutRef } from './types.ts'

/**
 * The sets from the latest finished workout (other than the viewed one, started before it)
 * with at least one logged set of the exercise, ordered by workout-exercise position then
 * set number, with that workout's notes on the exercise. Warm-ups are included. Nothing when there is no such workout. Workouts with the
 * same started-at are told apart by workout id (the later id counts as later), as in progress.
 */
export function lastTime(history: readonly HistorySet[], viewed: WorkoutRef): LastTime | null {
  const viewedStart = epochMs(viewed.startedAt)
  let latest: HistorySet | null = null
  for (const set of history) {
    const earlierFinished =
      set.workoutEndedAt !== null &&
      set.workoutId !== viewed.id &&
      epochMs(set.workoutStartedAt) < viewedStart
    if (!earlierFinished) continue
    if (latest === null || compareWorkoutsEarliestFirst(set, latest) > 0) latest = set
  }
  if (latest === null) return null

  const workoutId = latest.workoutId
  const sets = history
    .filter((set) => set.workoutId === workoutId)
    .sort((a, b) => a.workoutExercisePosition - b.workoutExercisePosition || a.setNumber - b.setNumber)
  const notes: string[] = []
  const seen = new Set<string>()
  for (const set of sets) {
    if (seen.has(set.workoutExerciseId)) continue
    seen.add(set.workoutExerciseId)
    const note = set.workoutExerciseNotes?.trim()
    if (note) notes.push(note)
  }
  return { workoutStartedAt: latest.workoutStartedAt, sets, notes }
}

/**
 * The heaviest working set over the whole history, including the in-progress workout.
 * Ties go to more reps, then the earlier set. Nothing when there are no working sets.
 */
export function heaviestEver(history: readonly HistorySet[]): SetSummary | null {
  let heaviest: HistorySet | null = null
  for (const set of history) {
    if (set.isWarmup) continue
    if (heaviest === null || isHeavierSet(set, heaviest)) heaviest = set
  }
  if (heaviest === null) return null
  return summarizeSet(heaviest)
}

/** The weight, reps and completed-at of a set. */
export function summarizeSet(set: HistorySet): SetSummary {
  return { weightLb: set.weightLb, reps: set.reps, completedAt: set.completedAt }
}

/** Heavier weight wins; ties go to more reps, then the earlier set. */
function isHeavierSet(candidate: HistorySet, current: HistorySet): boolean {
  if (candidate.weightLb !== current.weightLb) return candidate.weightLb > current.weightLb
  if (candidate.reps !== current.reps) return candidate.reps > current.reps
  return compareSetsEarliestFirst(candidate, current) < 0
}

/**
 * An exercise's history with the viewed workout's current sets of it: the viewed workout's sets in
 * `history` (loaded earlier, possibly stale) are replaced by those in `viewed`, from every workout
 * exercise of `exerciseId`. Feed the result to `lastTime` and `heaviestEver`.
 */
export function historyWithViewedWorkout(
  history: readonly HistorySet[],
  viewed: ViewedWorkout,
  exerciseId: string,
): HistorySet[] {
  const viewedSets = viewed.exercises
    .filter((item) => item.exerciseId === exerciseId)
    .flatMap((item) =>
      item.sets.map(
        (set): HistorySet => ({
          id: set.id,
          workoutId: viewed.id,
          workoutStartedAt: viewed.startedAt,
          workoutEndedAt: viewed.endedAt,
          workoutExerciseId: item.id,
          workoutExercisePosition: item.position,
          workoutExerciseNotes: item.notes,
          setNumber: set.setNumber,
          weightLb: set.weightLb,
          reps: set.reps,
          rpe: set.rpe,
          isWarmup: set.isWarmup,
          completedAt: set.completedAt,
        }),
      ),
    )
  return [...history.filter((set) => set.workoutId !== viewed.id), ...viewedSets]
}
