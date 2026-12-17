// The "Export my data" document. Row types mirror the database tables column for column
// (snake_case keys, a deliberate exception to the camelCase domain types): the file is a
// contract that follows the schema in supabase/migrations and maps to Swift Codable structs.

import type { TimerPhase } from './types.ts'

/** `profiles` row. */
export type ProfileRow = { id: string; created_at: string }

/** `exercises` row. `owner_id` null = built-in. */
export type ExerciseRow = {
  id: string
  owner_id: string | null
  name: string
  primary_muscles: string[]
  equipment: string | null
  image_url: string | null
  instructions: string | null
  is_compound: boolean
  archived_at: string | null
}

/** `splits` row. */
export type SplitRow = { id: string; user_id: string; name: string; is_active: boolean }

/** `split_days` row. */
export type SplitDayRow = { id: string; split_id: string; name: string; position: number }

/** `split_day_exercises` row. */
export type SplitDayExerciseRow = {
  id: string
  split_day_id: string
  exercise_id: string
  position: number
  target_sets: number
  target_reps: number
}

/** `workouts` row. `ended_at` null = in progress. */
export type WorkoutRow = {
  id: string
  user_id: string
  split_day_id: string | null
  started_at: string
  ended_at: string | null
  /** Matches the `workouts_timer_phase_check` constraint. */
  timer_phase: TimerPhase
  phase_started_at: string
  active_seconds: number
  rest_seconds: number
  notes: string | null
  /** The import that created this workout; null for a logged workout. */
  import_id: string | null
}

/** `imports` row: one CSV import. `source_name` null = pasted. */
export type ImportTableRow = {
  id: string
  user_id: string
  source_name: string | null
  workout_count: number
  set_count: number
  created_at: string
}

/** `workout_exercises` row. */
export type WorkoutExerciseRow = {
  id: string
  workout_id: string
  exercise_id: string
  position: number
  target_sets: number | null
  target_reps: number | null
  notes: string | null
}

/** `sets` row. Weight in pounds as stored. */
export type SetRow = {
  id: string
  workout_exercise_id: string
  set_number: number
  weight_lb: number
  reps: number
  rpe: number | null
  is_warmup: boolean
  completed_at: string
}

/** `body_weights` row. `measured_on` is `YYYY-MM-DD`; weight in pounds as stored. */
export type BodyWeightRow = { id: string; user_id: string; measured_on: string; weight_lb: number }

export type ExportTables = {
  profiles: ProfileRow[]
  /** Custom exercises only, archived ones included. */
  exercises: ExerciseRow[]
  splits: SplitRow[]
  split_days: SplitDayRow[]
  split_day_exercises: SplitDayExerciseRow[]
  imports: ImportTableRow[]
  /** Includes a workout in progress. */
  workouts: WorkoutRow[]
  workout_exercises: WorkoutExerciseRow[]
  sets: SetRow[]
  body_weights: BodyWeightRow[]
}

export type ExportTableName = keyof ExportTables

export type ExportUser = { id: string; email: string }

/**
 * Every row the user can see, as fetched, in any order. `exercises` is the full visible list:
 * built-ins plus the user's own customs.
 */
export type ExportRows = ExportTables & { user: ExportUser }

export type UserDataExport = {
  format: 'gym-tracker-export'
  version: 1
  /** ISO 8601 UTC. */
  exported_at: string
  user: ExportUser
  counts: Record<ExportTableName, number>
  /** `{ id, name }` of each built-in exercise the user's splits or workouts refer to. */
  referenced_built_in_exercises: { id: string; name: string }[]
  tables: ExportTables
}

/** Builds the export document from the fetched rows. `exportedAt` is an ISO 8601 UTC string. */
export function buildUserDataExport(rows: ExportRows, exportedAt: string): UserDataExport {
  // Children follow their parent's order, then position within the parent. Rows without a
  // position or parent go by created/started/measured time, or by name where a table has no time.
  const splits = sortRows(rows.splits, byNameThenId)
  const splitDays = sortChildren(rows.split_days, splits, (row) => row.split_id, (row) => row.position)
  const workouts = sortRows(rows.workouts, byTimeThenId((row) => row.started_at))
  const workoutExercises = sortChildren(rows.workout_exercises, workouts, (row) => row.workout_id, (row) => row.position)
  const tables: ExportTables = {
    profiles: sortRows(rows.profiles, byTimeThenId((row) => row.created_at)),
    exercises: sortRows(
      rows.exercises.filter((exercise) => exercise.owner_id !== null),
      byNameThenId,
    ),
    splits,
    split_days: splitDays,
    split_day_exercises: sortChildren(rows.split_day_exercises, splitDays, (row) => row.split_day_id, (row) => row.position),
    imports: sortRows(rows.imports, byTimeThenId((row) => row.created_at)),
    workouts,
    workout_exercises: workoutExercises,
    sets: sortChildren(rows.sets, workoutExercises, (row) => row.workout_exercise_id, (row) => row.set_number),
    body_weights: sortRows(rows.body_weights, byTimeThenId((row) => row.measured_on)),
  }
  return {
    format: 'gym-tracker-export',
    version: 1,
    exported_at: exportedAt,
    user: rows.user,
    counts: countRows(tables),
    referenced_built_in_exercises: referencedBuiltIns(rows),
    tables,
  }
}

function countRows(tables: ExportTables): Record<ExportTableName, number> {
  const entries = Object.entries(tables) as [ExportTableName, unknown[]][]
  return Object.fromEntries(entries.map(([name, rows]) => [name, rows.length])) as Record<ExportTableName, number>
}

function referencedBuiltIns(rows: ExportRows): { id: string; name: string }[] {
  const referenced = new Set([
    ...rows.split_day_exercises.map((row) => row.exercise_id),
    ...rows.workout_exercises.map((row) => row.exercise_id),
  ])
  return rows.exercises
    .filter((exercise) => exercise.owner_id === null && referenced.has(exercise.id))
    .map(({ id, name }) => ({ id, name }))
    .sort(byNameThenId)
}

type Compare<T> = (a: T, b: T) => number

function sortRows<T>(rows: T[], compare: Compare<T>): T[] {
  return [...rows].sort(compare)
}

/**
 * Children grouped in their parent's order (`sortedParents`), then by position, then id.
 * A child whose parent isn't in the export (never expected) goes last, grouped by parent id.
 */
function sortChildren<T extends { id: string }>(
  rows: T[],
  sortedParents: { id: string }[],
  parentId: (row: T) => string,
  position: (row: T) => number,
): T[] {
  const parentRank = new Map(sortedParents.map((parent, index) => [parent.id, index]))
  const rank = (row: T) => parentRank.get(parentId(row)) ?? sortedParents.length
  return sortRows(
    rows,
    (a, b) =>
      rank(a) - rank(b) ||
      compareText(parentId(a), parentId(b)) ||
      position(a) - position(b) ||
      compareText(a.id, b.id),
  )
}

function byNameThenId(a: { id: string; name: string }, b: { id: string; name: string }): number {
  return compareText(a.name, b.name) || compareText(a.id, b.id)
}

/** By a timestamp or `YYYY-MM-DD` date as an instant, then its text (sub-millisecond digits), then id. */
function byTimeThenId<T extends { id: string }>(time: (row: T) => string): Compare<T> {
  return (a, b) =>
    Date.parse(time(a)) - Date.parse(time(b)) || compareText(time(a), time(b)) || compareText(a.id, b.id)
}

// Code-unit order, not locale order, so the document is identical on every device.
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** The export file name for a `YYYY-MM-DD` local calendar date. */
export function exportFileName(localDate: string): string {
  return `gym-tracker-export-${localDate}.json`
}
