import { describe, expect, it } from 'vitest'
import { buildUserDataExport, exportFileName } from './index.ts'
import {
  bodyWeightRow,
  exerciseRow,
  exportRows,
  importRow,
  profileRow,
  setRow,
  splitDayExerciseRow,
  splitDayRow,
  splitRow,
  workoutExerciseRow,
  workoutRow,
} from './testing/exportRows.ts'

const EXPORTED_AT = '2026-12-05T18:30:00.000Z'

describe('user data export', () => {
  it('an empty account exports every table empty with zero counts', () => {
    const rows = exportRows()

    expect(buildUserDataExport(rows, EXPORTED_AT)).toEqual({
      format: 'gym-tracker-export',
      version: 1,
      exported_at: EXPORTED_AT,
      user: { id: 'user-1', email: 'lifter@example.com' },
      counts: {
        profiles: 0,
        exercises: 0,
        splits: 0,
        split_days: 0,
        split_day_exercises: 0,
        imports: 0,
        workouts: 0,
        workout_exercises: 0,
        sets: 0,
        body_weights: 0,
      },
      referenced_built_in_exercises: [],
      tables: {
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
      },
    })
  })
})

describe('user data export: exercises', () => {
  it('keeps custom exercises in full, archived ones included, and no built-ins among them', () => {
    const curl = exerciseRow({ id: 'c1', name: 'Cable curl', equipment: 'cable', is_compound: false })
    const oldFly = exerciseRow({ id: 'c2', name: 'Old fly', archived_at: '2026-02-01T00:00:00+00:00' })
    const squat = exerciseRow({ id: 'b1', owner_id: null, name: 'Barbell squat' })

    const doc = buildUserDataExport(exportRows({ exercises: [squat, curl, oldFly] }), EXPORTED_AT)

    expect(doc.tables.exercises).toEqual([curl, oldFly])
    expect(doc.counts.exercises).toBe(2)
  })

  it('lists each built-in a split day or workout refers to once, as id and name; unused built-ins are left out', () => {
    const squat = exerciseRow({ id: 'b1', owner_id: null, name: 'Barbell squat', image_url: 'https://img/squat.jpg' })
    const bench = exerciseRow({ id: 'b2', owner_id: null, name: 'Bench press' })
    const unused = exerciseRow({ id: 'b3', owner_id: null, name: 'Zercher squat' })
    const rows = exportRows({
      exercises: [unused, bench, squat],
      splits: [splitRow({ id: 's1' })],
      split_days: [splitDayRow({ id: 'd1', split_id: 's1' })],
      split_day_exercises: [splitDayExerciseRow({ id: 'sde1', split_day_id: 'd1', exercise_id: 'b1' })],
      workouts: [workoutRow({ id: 'w1' })],
      workout_exercises: [
        workoutExerciseRow({ id: 'we1', workout_id: 'w1', exercise_id: 'b1', position: 0 }),
        workoutExerciseRow({ id: 'we2', workout_id: 'w1', exercise_id: 'b2', position: 1 }),
      ],
    })

    expect(buildUserDataExport(rows, EXPORTED_AT).referenced_built_in_exercises).toEqual([
      { id: 'b1', name: 'Barbell squat' },
      { id: 'b2', name: 'Bench press' },
    ])
  })
})

describe('user data export: order', () => {
  /** An account whose rows are fetched out of order: parents interleaved, positions and times reversed. */
  function unorderedAccount() {
    return exportRows({
      profiles: [profileRow()],
      exercises: [exerciseRow({ id: 'c1', name: 'Zottman curl' }), exerciseRow({ id: 'c2', name: 'Arm curl' })],
      splits: [splitRow({ id: 's1', name: 'PPL' }), splitRow({ id: 's2', name: 'Arnold' })],
      split_days: [
        splitDayRow({ id: 'd1', split_id: 's1', position: 1 }),
        splitDayRow({ id: 'd3', split_id: 's2', position: 0 }),
        splitDayRow({ id: 'd2', split_id: 's1', position: 0 }),
      ],
      split_day_exercises: [
        splitDayExerciseRow({ id: 'sde1', split_day_id: 'd1', exercise_id: 'c1', position: 0 }),
        splitDayExerciseRow({ id: 'sde2', split_day_id: 'd2', exercise_id: 'c1', position: 1 }),
        splitDayExerciseRow({ id: 'sde4', split_day_id: 'd3', exercise_id: 'c2', position: 0 }),
        splitDayExerciseRow({ id: 'sde3', split_day_id: 'd2', exercise_id: 'c2', position: 0 }),
      ],
      imports: [
        importRow({ id: 'i2', created_at: '2026-02-01T09:00:00+00:00' }),
        importRow({ id: 'i1', created_at: '2026-01-15T09:00:00+00:00' }),
      ],
      workouts: [
        workoutRow({ id: 'w1', started_at: '2026-01-02T10:00:00+00:00' }),
        workoutRow({ id: 'w3', started_at: '2026-01-01T10:00:00+00:00' }),
        workoutRow({ id: 'w2', started_at: '2026-01-01T10:00:00+00:00' }),
      ],
      workout_exercises: [
        workoutExerciseRow({ id: 'we1', workout_id: 'w1', exercise_id: 'c1', position: 0 }),
        workoutExerciseRow({ id: 'we2', workout_id: 'w2', exercise_id: 'c1', position: 1 }),
        workoutExerciseRow({ id: 'we3', workout_id: 'w2', exercise_id: 'c2', position: 0 }),
      ],
      sets: [
        setRow({ id: 'st1', workout_exercise_id: 'we1', set_number: 1 }),
        setRow({ id: 'st2', workout_exercise_id: 'we3', set_number: 2 }),
        setRow({ id: 'st3', workout_exercise_id: 'we3', set_number: 1 }),
      ],
      body_weights: [
        bodyWeightRow({ id: 'bw1', measured_on: '2026-01-03' }),
        bodyWeightRow({ id: 'bw2', measured_on: '2026-01-01' }),
      ],
    })
  }

  const ids = (rows: { id: string }[]) => rows.map((row) => row.id)

  it('orders rows by position within their parent, otherwise by time or name, then id', () => {
    const { tables } = buildUserDataExport(unorderedAccount(), EXPORTED_AT)

    expect({
      exercises: ids(tables.exercises),
      splits: ids(tables.splits),
      split_days: ids(tables.split_days),
      split_day_exercises: ids(tables.split_day_exercises),
      imports: ids(tables.imports),
      workouts: ids(tables.workouts),
      workout_exercises: ids(tables.workout_exercises),
      sets: ids(tables.sets),
      body_weights: ids(tables.body_weights),
    }).toEqual({
      exercises: ['c2', 'c1'],
      splits: ['s2', 's1'],
      split_days: ['d3', 'd2', 'd1'],
      split_day_exercises: ['sde4', 'sde3', 'sde2', 'sde1'],
      imports: ['i1', 'i2'],
      workouts: ['w2', 'w3', 'w1'],
      workout_exercises: ['we3', 'we2', 'we1'],
      sets: ['st3', 'st2', 'st1'],
      body_weights: ['bw2', 'bw1'],
    })
  })

  it('the same rows in another order give an identical document', () => {
    const rows = unorderedAccount()
    const reversed = Object.fromEntries(
      Object.entries(rows).map(([table, value]) => [table, Array.isArray(value) ? [...value].reverse() : value]),
    ) as typeof rows

    expect(buildUserDataExport(reversed, EXPORTED_AT)).toEqual(buildUserDataExport(rows, EXPORTED_AT))
  })
})

describe('user data export: rows as stored', () => {
  it('counts the rows each table exports', () => {
    const rows = exportRows({
      profiles: [profileRow()],
      exercises: [exerciseRow({ id: 'c1' }), exerciseRow({ id: 'b1', owner_id: null })],
      splits: [splitRow({ id: 's1' })],
      split_days: [splitDayRow({ id: 'd1', split_id: 's1' }), splitDayRow({ id: 'd2', split_id: 's1', position: 1 })],
      split_day_exercises: [splitDayExerciseRow({ id: 'sde1', split_day_id: 'd1', exercise_id: 'b1' })],
      imports: [importRow({ id: 'i1' })],
      workouts: [workoutRow({ id: 'w1', import_id: 'i1' })],
      workout_exercises: [workoutExerciseRow({ id: 'we1', workout_id: 'w1', exercise_id: 'c1' })],
      sets: [
        setRow({ id: 'st1', workout_exercise_id: 'we1', set_number: 1 }),
        setRow({ id: 'st2', workout_exercise_id: 'we1', set_number: 2 }),
        setRow({ id: 'st3', workout_exercise_id: 'we1', set_number: 3 }),
      ],
      body_weights: [bodyWeightRow({ id: 'bw1' })],
    })

    expect(buildUserDataExport(rows, EXPORTED_AT).counts).toEqual({
      profiles: 1,
      exercises: 1,
      splits: 1,
      split_days: 2,
      split_day_exercises: 1,
      imports: 1,
      workouts: 1,
      workout_exercises: 1,
      sets: 3,
      body_weights: 1,
    })
  })

  it('keeps a workout in progress, nulls as null and weights in lb exactly as stored', () => {
    const inProgress = workoutRow({
      id: 'w1',
      ended_at: null,
      notes: null,
      split_day_id: null,
      timer_phase: 'rest',
      active_seconds: 754,
      rest_seconds: 180,
    })
    const exercise = workoutExerciseRow({ id: 'we1', workout_id: 'w1', exercise_id: 'c1', target_sets: null, target_reps: null })
    const set = setRow({ id: 'st1', workout_exercise_id: 'we1', weight_lb: 182.5, rpe: null, is_warmup: true })
    const bodyWeight = bodyWeightRow({ id: 'bw1', weight_lb: 181.4 })
    const rows = exportRows({ workouts: [inProgress], workout_exercises: [exercise], sets: [set], body_weights: [bodyWeight] })

    const { tables } = buildUserDataExport(rows, EXPORTED_AT)

    expect(tables.workouts).toEqual([inProgress])
    expect(tables.workout_exercises).toEqual([exercise])
    expect(tables.sets).toEqual([set])
    expect(tables.body_weights).toEqual([bodyWeight])
  })

  it("keeps each import as stored and each imported workout's import id", () => {
    const pasted = importRow({ id: 'i1', source_name: null, workout_count: 1, set_count: 4 })
    const fromFile = importRow({ id: 'i2', source_name: 'log.csv', created_at: '2026-01-02T09:00:00+00:00' })
    const imported = workoutRow({ id: 'w1', import_id: 'i1' })
    const logged = workoutRow({ id: 'w2', started_at: '2026-01-03T10:00:00+00:00' })
    const rows = exportRows({ imports: [fromFile, pasted], workouts: [logged, imported] })

    const { tables } = buildUserDataExport(rows, EXPORTED_AT)

    expect(tables.imports).toEqual([pasted, fromFile])
    expect(tables.workouts.map((workout) => [workout.id, workout.import_id])).toEqual([
      ['w1', 'i1'],
      ['w2', null],
    ])
  })
})

describe('export file name', () => {
  it('names the file with the local date', () => {
    expect(exportFileName('2026-03-07')).toBe('gym-tracker-export-2026-03-07.json')
  })
})
