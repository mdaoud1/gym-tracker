// Test-data builders shared by all domain tests. Each fills in defaults so a test states
// only what matters. Imports types from the public entry point only.
import type { HistorySet, WorkoutRef } from '../index.ts'

let nextSetId = 1

const DEFAULT_STARTED_AT = '2026-01-01T10:00:00.000Z'

/** One history set. Defaults: a finished workout 'w1', 100 lb × 5, working set, set 1. */
export function historySet(overrides: Partial<HistorySet> = {}): HistorySet {
  const workoutStartedAt = overrides.workoutStartedAt ?? DEFAULT_STARTED_AT
  return {
    id: `set-${nextSetId++}`,
    workoutId: 'w1',
    workoutStartedAt,
    workoutEndedAt: addMinutes(workoutStartedAt, 60),
    workoutExerciseId: `${overrides.workoutId ?? 'w1'}-we1`,
    workoutExercisePosition: 0,
    setNumber: 1,
    weightLb: 100,
    reps: 5,
    rpe: null,
    isWarmup: false,
    completedAt: workoutStartedAt,
    ...overrides,
  }
}

/** A workout ref. Default: 'viewed', started 2026-06-01. */
export function workoutRef(overrides: Partial<WorkoutRef> = {}): WorkoutRef {
  return { id: 'viewed', startedAt: '2026-06-01T10:00:00.000Z', ...overrides }
}

type WorkoutFields = {
  id: string
  startedAt: string
  /** Default: one hour after startedAt. Pass null for an in-progress workout. */
  endedAt?: string | null
}

/**
 * A workout to build sets in. `set()` returns a history set inside it; its completedAt
 * defaults to one minute after the workout start per set number.
 */
export function workout(fields: WorkoutFields) {
  const endedAt = fields.endedAt === undefined ? addMinutes(fields.startedAt, 60) : fields.endedAt
  return {
    ref: { id: fields.id, startedAt: fields.startedAt } satisfies WorkoutRef,
    set(overrides: Partial<HistorySet> = {}): HistorySet {
      const setNumber = overrides.setNumber ?? 1
      return historySet({
        workoutId: fields.id,
        workoutStartedAt: fields.startedAt,
        workoutEndedAt: endedAt,
        workoutExerciseId: `${fields.id}-we1`,
        setNumber,
        completedAt: addMinutes(fields.startedAt, setNumber),
        ...overrides,
      })
    },
  }
}

/**
 * History sets in the order given: each completes one minute after the previous one, so
 * "earlier" follows array order. Each entry overrides the history-set defaults. Returns a
 * tuple of the same length, so `sets[1]` is typed as a set.
 */
export function setsInOrder<const T extends readonly Partial<HistorySet>[]>(
  ...specs: T
): { -readonly [K in keyof T]: HistorySet } {
  return specs.map((spec, index) =>
    historySet({ completedAt: addMinutes(DEFAULT_STARTED_AT, index + 1), ...spec }),
  ) as { -readonly [K in keyof T]: HistorySet }
}

function addMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString()
}
