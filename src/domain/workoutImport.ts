// Workout import: reads a CSV in the import format (one row per set:
// `date,exercise,weight,reps,rpe,warmup,notes`) and plans the finished workouts it becomes.
// Two steps: Read (CSV text → checked rows) and Plan (checked rows + a resolution per name → workouts).
// Pure and clock-free: the caller passes today's local date.

import { byName } from './positions.ts'
import { MAX_WEIGHT_LB, MIN_WEIGHT_LB } from './setInput.ts'
import type { SearchableExercise } from './types.ts'

export type ImportUnit = 'lb' | 'kg'

export type ReadWorkoutImportOptions = {
  /** The unit the file's weights are in. Rows come back in pounds. */
  unit: ImportUnit
  /** Today's local date, `YYYY-MM-DD`. Later dates are bad rows. */
  today: string
}

/** One valid set row. `line` is its 1-based line in the file. */
export type ImportRow = {
  line: number
  /** `YYYY-MM-DD`. */
  date: string
  /** The exercise name as written in the file (trimmed). */
  exercise: string
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
  /** Null when empty. */
  notes: string | null
}

export type ImportRowProblem =
  | 'bad-date'
  | 'future-date'
  | 'missing-exercise'
  | 'bad-weight'
  | 'negative-weight'
  | 'weight-too-heavy'
  | 'bad-reps'
  | 'bad-rpe'
  | 'bad-warmup'

/** A row that was skipped, with the first problem found in it. */
export type BadImportRow = { line: number; reason: ImportRowProblem }

export type ImportWarning = { kind: 'ignored-columns'; columns: string[] }

/** A distinct exercise name in the file and how many valid sets use it. */
export type ImportName = { name: string; setCount: number }

/** A file that was read: its valid rows, bad rows and distinct names (first-appearance order). */
export type CheckedImport = {
  rows: ImportRow[]
  badRows: BadImportRow[]
  warnings: ImportWarning[]
  names: ImportName[]
}

/** Why the whole file can't be read. */
export type ImportFileFailure = { kind: 'empty' } | { kind: 'missing-columns'; columns: string[] }

export type ReadWorkoutImportResult = { ok: true; checked: CheckedImport } | { ok: false; failure: ImportFileFailure }

const REQUIRED_COLUMNS = ['date', 'exercise', 'weight', 'reps'] as const
const OPTIONAL_COLUMNS = ['rpe', 'warmup', 'notes'] as const
type Column = (typeof REQUIRED_COLUMNS)[number] | (typeof OPTIONAL_COLUMNS)[number]

/** Reads CSV text in the import format. Columns are found by header name, in any order. */
export function readWorkoutImport(text: string, options: ReadWorkoutImportOptions): ReadWorkoutImportResult {
  const lines = csvLines(text)
  const header = lines[0]
  if (!header) return { ok: false, failure: { kind: 'empty' } }

  const names = header.cells.map((cell) => cell.trim().toLowerCase())
  const missing = REQUIRED_COLUMNS.filter((column) => !names.includes(column))
  if (missing.length > 0) return { ok: false, failure: { kind: 'missing-columns', columns: missing } }

  const columnIndex = new Map<Column, number>()
  for (const column of [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]) {
    const index = names.indexOf(column)
    if (index !== -1) columnIndex.set(column, index)
  }

  const rows: ImportRow[] = []
  const badRows: BadImportRow[] = []
  for (const { line, cells } of lines.slice(1)) {
    const cell = (column: Column) => {
      const index = columnIndex.get(column)
      return index === undefined ? '' : (cells[index] ?? '').trim()
    }
    const checked = checkRow(line, cell, options)
    if ('reason' in checked) badRows.push(checked)
    else rows.push(checked)
  }

  return { ok: true, checked: { rows, badRows, warnings: [], names: distinctNames(rows) } }
}

/** The non-blank lines of the text, split into cells, with their 1-based line numbers. */
function csvLines(text: string): { line: number; cells: string[] }[] {
  return text
    .split('\n')
    .map((raw, index) => ({ line: index + 1, raw: raw.replace(/\r$/, '') }))
    .filter(({ raw }) => raw.trim() !== '')
    .map(({ line, raw }) => ({ line, cells: raw.split(',') }))
}

function checkRow(
  line: number,
  cell: (column: Column) => string,
  options: ReadWorkoutImportOptions,
): ImportRow | BadImportRow {
  const date = cell('date')
  if (!isCalendarDate(date)) return { line, reason: 'bad-date' }
  if (date > options.today) return { line, reason: 'future-date' }

  const exercise = cell('exercise')
  if (exercise === '') return { line, reason: 'missing-exercise' }

  const weightLb = parseNumber(cell('weight'))
  if (weightLb === null) return { line, reason: 'bad-weight' }
  if (weightLb < MIN_WEIGHT_LB) return { line, reason: 'negative-weight' }
  if (weightLb > MAX_WEIGHT_LB) return { line, reason: 'weight-too-heavy' }

  const reps = parseNumber(cell('reps'))
  if (reps === null || !Number.isInteger(reps) || reps < 1) return { line, reason: 'bad-reps' }

  // RPE follows the logger's rule: empty, or 1–10 in 0.5 steps.
  const rpe = cell('rpe') === '' ? null : parseNumber(cell('rpe'))
  if (cell('rpe') !== '' && (rpe === null || rpe < 1 || rpe > 10 || !Number.isInteger(rpe * 2))) {
    return { line, reason: 'bad-rpe' }
  }

  const warmup = cell('warmup').toLowerCase()
  if (warmup !== '' && warmup !== 'yes') return { line, reason: 'bad-warmup' }

  const notes = cell('notes')
  return { line, date, exercise, weightLb, reps, rpe, isWarmup: warmup === 'yes', notes: notes === '' ? null : notes }
}

/** A plain decimal number, or null when the text is empty or not a number. */
function parseNumber(text: string): number | null {
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return null
  return Number(text)
}

/** `YYYY-MM-DD` naming a real calendar date. */
function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function distinctNames(rows: readonly ImportRow[]): ImportName[] {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.exercise, (counts.get(row.exercise) ?? 0) + 1)
  return [...counts].map(([name, setCount]) => ({ name, setCount }))
}

/** What a name in the file becomes: a library exercise (built-in or the user's own custom). */
export type ImportResolution = { kind: 'exercise'; exerciseId: string }

/** Resolutions keyed by the name exactly as it appears in `CheckedImport.names`. */
export type ImportResolutions = Readonly<Record<string, ImportResolution>>

export type PlannedSet = {
  /** 1..n within the workout exercise, in file order. */
  setNumber: number
  weightLb: number
  reps: number
  rpe: number | null
  isWarmup: boolean
}

export type PlannedExercise = { exerciseId: string; sets: PlannedSet[] }

/** One finished workout to create: one per date in the file. */
export type PlannedWorkout = {
  /** `YYYY-MM-DD`, local to the user. */
  date: string
  /** Set notes, one line per exercise (`Name: note; note`), each note once. Null when there are none. */
  notes: string | null
  /** In order of first appearance that day. */
  exercises: PlannedExercise[]
}

export type ImportSummary = {
  workoutCount: number
  setCount: number
  /** Distinct exercises across the import. */
  exerciseCount: number
  /** Null when the plan is empty. */
  firstDate: string | null
  lastDate: string | null
}

export type ImportPlan = {
  workouts: PlannedWorkout[]
  summary: ImportSummary
  /** Planned dates that already have a finished workout in the app, in date order, each once. */
  clashDates: string[]
}

export type PlanWorkoutImportResult = { ok: true; plan: ImportPlan } | { ok: false; unresolvedNames: string[] }

/**
 * The workouts a checked import becomes: one per date, in date order. Within a date, exercises keep the
 * order they first appear in (an exercise that comes back later keeps its one entry) and sets keep file order.
 * Every name must have a resolution. `existingDates` are the local `YYYY-MM-DD` dates of the user's
 * finished workouts; planned dates among them are reported as clashes (the import still goes ahead).
 */
export function planWorkoutImport(
  checked: CheckedImport,
  resolutions: ImportResolutions,
  existingDates: readonly string[],
): PlanWorkoutImportResult {
  const unresolvedNames = checked.names.map(({ name }) => name).filter((name) => !Object.hasOwn(resolutions, name))
  if (unresolvedNames.length > 0) return { ok: false, unresolvedNames }

  const rowsByDate = new Map<string, ImportRow[]>()
  for (const row of checked.rows) rowsByDate.set(row.date, [...(rowsByDate.get(row.date) ?? []), row])
  const dates = [...rowsByDate.keys()].sort()

  const workouts = dates.map((date) => planWorkout(date, rowsByDate.get(date) ?? [], resolutions))
  const existing = new Set(existingDates)
  const exerciseIds = new Set(workouts.flatMap((workout) => workout.exercises.map((item) => item.exerciseId)))
  const setCount = workouts.reduce(
    (total, workout) => total + workout.exercises.reduce((sum, item) => sum + item.sets.length, 0),
    0,
  )

  return {
    ok: true,
    plan: {
      workouts,
      summary: {
        workoutCount: workouts.length,
        setCount,
        exerciseCount: exerciseIds.size,
        firstDate: dates[0] ?? null,
        lastDate: dates[dates.length - 1] ?? null,
      },
      clashDates: dates.filter((date) => existing.has(date)),
    },
  }
}

function planWorkout(date: string, rows: readonly ImportRow[], resolutions: ImportResolutions): PlannedWorkout {
  const exercises = new Map<string, { name: string; sets: PlannedSet[]; notes: string[] }>()
  for (const row of rows) {
    const resolution = resolutions[row.exercise]
    if (!resolution) continue
    const item = exercises.get(resolution.exerciseId) ?? { name: row.exercise, sets: [], notes: [] }
    item.sets.push({ setNumber: item.sets.length + 1, weightLb: row.weightLb, reps: row.reps, rpe: row.rpe, isWarmup: row.isWarmup })
    if (row.notes !== null && !item.notes.includes(row.notes)) item.notes.push(row.notes)
    exercises.set(resolution.exerciseId, item)
  }

  const noteLines = [...exercises.values()].filter((item) => item.notes.length > 0).map((item) => `${item.name}: ${item.notes.join('; ')}`)
  return {
    date,
    notes: noteLines.length > 0 ? noteLines.join('\n') : null,
    exercises: [...exercises].map(([exerciseId, item]) => ({ exerciseId, sets: item.sets })),
  }
}

/** How a name in the file matches the library. Ticket 05 adds ranked suggestions. */
export type ImportMatch = { kind: 'exact'; exerciseId: string } | { kind: 'none' }

export type ImportNameMatch = { name: string; match: ImportMatch }

/**
 * Matches each distinct name against the user's searchable exercises (built-in and custom). A name
 * matches exactly when it equals an exercise's name ignoring case, spacing and punctuation. Archived
 * exercises never match. When several exercises are equal, the first by name then id wins, so input
 * order never matters.
 */
export function matchImportNames(
  names: readonly ImportName[],
  exercises: readonly SearchableExercise[],
): ImportNameMatch[] {
  const byKey = new Map<string, string>()
  for (const exercise of exercises.filter((e) => e.archivedAt === null).sort(byName)) {
    const key = exactKey(exercise.name)
    if (!byKey.has(key)) byKey.set(key, exercise.id)
  }
  return names.map(({ name }) => {
    const exerciseId = byKey.get(exactKey(name))
    return { name, match: exerciseId === undefined ? { kind: 'none' } : { kind: 'exact', exerciseId } }
  })
}

/** A name with case, spacing and punctuation removed. */
function exactKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}
