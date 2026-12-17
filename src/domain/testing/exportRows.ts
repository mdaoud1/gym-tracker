// Row builders for the user data export tests. Each fills in defaults for every column so a
// test states only what matters. Keys are snake_case: the rows mirror the database tables.
import type {
  BodyWeightRow,
  ExerciseRow,
  ExportRows,
  ImportTableRow,
  ProfileRow,
  SetRow,
  SplitDayExerciseRow,
  SplitDayRow,
  SplitRow,
  WorkoutExerciseRow,
  WorkoutRow,
} from '../index.ts'

export const USER_ID = 'user-1'

/** The fetched rows of an account. Default: user-1 with no rows at all. */
export function exportRows(overrides: Partial<ExportRows> = {}): ExportRows {
  return {
    user: { id: USER_ID, email: 'lifter@example.com' },
    profiles: [],
    exercises: [],
    splits: [],
    split_days: [],
    split_day_exercises: [],
    imports: [],
    workouts: [],
    workout_exercises: [],
    sets: [],
    body_weights: [],
    ...overrides,
  }
}

export function profileRow(overrides: Partial<ProfileRow> = {}): ProfileRow {
  return { id: USER_ID, created_at: '2026-01-01T00:00:00+00:00', ...overrides }
}

/** A custom exercise owned by user-1. Pass `owner_id: null` for a built-in. */
export function exerciseRow(overrides: Partial<ExerciseRow> & { id: string }): ExerciseRow {
  return {
    owner_id: USER_ID,
    name: `Exercise ${overrides.id}`,
    primary_muscles: ['chest'],
    equipment: null,
    image_url: null,
    instructions: null,
    is_compound: false,
    archived_at: null,
    ...overrides,
  }
}

export function splitRow(overrides: Partial<SplitRow> & { id: string }): SplitRow {
  return { user_id: USER_ID, name: `Split ${overrides.id}`, is_active: false, ...overrides }
}

export function splitDayRow(overrides: Partial<SplitDayRow> & { id: string; split_id: string }): SplitDayRow {
  return { name: `Day ${overrides.id}`, position: 0, ...overrides }
}

export function splitDayExerciseRow(
  overrides: Partial<SplitDayExerciseRow> & { id: string; split_day_id: string; exercise_id: string },
): SplitDayExerciseRow {
  return { position: 0, target_sets: 3, target_reps: 8, ...overrides }
}

/** A finished workout. Pass `ended_at: null` for one in progress. */
export function workoutRow(overrides: Partial<WorkoutRow> & { id: string }): WorkoutRow {
  return {
    user_id: USER_ID,
    split_day_id: null,
    started_at: '2026-01-01T10:00:00+00:00',
    ended_at: '2026-01-01T11:00:00+00:00',
    timer_phase: 'active',
    phase_started_at: '2026-01-01T10:00:00+00:00',
    active_seconds: 0,
    rest_seconds: 0,
    notes: null,
    import_id: null,
    ...overrides,
  }
}

/** An import by user-1 of one workout with one set. */
export function importRow(overrides: Partial<ImportTableRow> & { id: string }): ImportTableRow {
  return { user_id: USER_ID, source_name: null, workout_count: 1, set_count: 1, created_at: '2026-01-01T09:00:00+00:00', ...overrides }
}

export function workoutExerciseRow(
  overrides: Partial<WorkoutExerciseRow> & { id: string; workout_id: string; exercise_id: string },
): WorkoutExerciseRow {
  return { position: 0, target_sets: null, target_reps: null, notes: null, ...overrides }
}

export function setRow(overrides: Partial<SetRow> & { id: string; workout_exercise_id: string }): SetRow {
  return {
    set_number: 1,
    weight_lb: 100,
    reps: 5,
    rpe: null,
    is_warmup: false,
    completed_at: '2026-01-01T10:05:00+00:00',
    ...overrides,
  }
}

export function bodyWeightRow(overrides: Partial<BodyWeightRow> & { id: string }): BodyWeightRow {
  return { user_id: USER_ID, measured_on: '2026-01-01', weight_lb: 180, ...overrides }
}
