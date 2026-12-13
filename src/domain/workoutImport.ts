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

/**
 * Why the whole file can't be imported. `no-header`: the first line names none of the required columns
 * (likely data with the header left off). `no-valid-rows`: every row is bad (listed) or there are none.
 * `too-many-sets`: more valid sets than one import takes.
 */
export type ImportFileFailure =
  | { kind: 'empty' }
  | { kind: 'no-header' }
  | { kind: 'missing-columns'; columns: string[] }
  | { kind: 'no-valid-rows'; badRows: BadImportRow[] }
  | { kind: 'too-many-sets'; setCount: number; limit: number }

export type ReadWorkoutImportResult = { ok: true; checked: CheckedImport } | { ok: false; failure: ImportFileFailure }

/** The most valid sets one import takes; a bigger file should be split. */
export const MAX_IMPORT_SETS = 5000

const REQUIRED_COLUMNS = ['date', 'exercise', 'weight', 'reps'] as const
const OPTIONAL_COLUMNS = ['rpe', 'warmup', 'notes'] as const
type Column = (typeof REQUIRED_COLUMNS)[number] | (typeof OPTIONAL_COLUMNS)[number]
const KNOWN_COLUMNS: readonly string[] = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]

/**
 * Reads CSV text in the import format (RFC 4180: quoted fields may hold commas, doubled quotes and line
 * breaks). Columns are found by header name, in any order; unknown columns are ignored with a warning.
 * A leading BOM, CRLF line endings, blank lines and Markdown code-fence lines are accepted.
 */
export function readWorkoutImport(text: string, options: ReadWorkoutImportOptions): ReadWorkoutImportResult {
  const records = csvRecords(text)
  const header = records[0]
  if (!header) return { ok: false, failure: { kind: 'empty' } }

  const names = header.cells.map((cell) => cell.trim().toLowerCase())
  const missing = REQUIRED_COLUMNS.filter((column) => !names.includes(column))
  if (missing.length === REQUIRED_COLUMNS.length) return { ok: false, failure: { kind: 'no-header' } }
  if (missing.length > 0) return { ok: false, failure: { kind: 'missing-columns', columns: missing } }

  const columnIndex = new Map<Column, number>()
  for (const column of [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS]) {
    const index = names.indexOf(column)
    if (index !== -1) columnIndex.set(column, index)
  }
  const ignored = header.cells
    .map((cell) => cell.trim())
    .filter((cell) => cell !== '' && !KNOWN_COLUMNS.includes(cell.toLowerCase()))
  const warnings: ImportWarning[] = ignored.length > 0 ? [{ kind: 'ignored-columns', columns: ignored }] : []

  const rows: ImportRow[] = []
  const badRows: BadImportRow[] = []
  for (const { line, cells } of records.slice(1)) {
    const cell = (column: Column) => {
      const index = columnIndex.get(column)
      return index === undefined ? '' : (cells[index] ?? '').trim()
    }
    const checked = checkRow(line, cell, options)
    if ('reason' in checked) badRows.push(checked)
    else rows.push(checked)
  }

  if (rows.length === 0) return { ok: false, failure: { kind: 'no-valid-rows', badRows } }
  if (rows.length > MAX_IMPORT_SETS) {
    return { ok: false, failure: { kind: 'too-many-sets', setCount: rows.length, limit: MAX_IMPORT_SETS } }
  }
  return { ok: true, checked: { rows, badRows, warnings, names: distinctNames(rows) } }
}

type CsvRecord = { /** 1-based line the record starts on. */ line: number; cells: string[] }

// A line that is only a Markdown code fence, e.g. ``` or ```csv (copied with a chat's code block).
const FENCE = /^\s*(```|~~~)[\w+-]*\s*$/

/**
 * The text's records (RFC 4180), each with the line it starts on. Blank records and code-fence lines are
 * dropped; a leading BOM is ignored; CRLF and LF both end a line. An unclosed quote runs to the end.
 */
function csvRecords(text: string): CsvRecord[] {
  const input = text.replace(/^\uFEFF/, '')
  const records: CsvRecord[] = []
  let cells: string[] = []
  let cell = ''
  let quoted = false // inside a quoted field
  let wasQuoted = false // the record has a quoted field (so it is never a fence line)
  let line = 1
  let recordLine = 1

  const endRecord = () => {
    cells.push(cell)
    const blank = cells.every((value) => value.trim() === '')
    const fence = !wasQuoted && cells.length === 1 && FENCE.test(cells[0] ?? '')
    if (!blank && !fence) records.push({ line: recordLine, cells })
    cells = []
    cell = ''
    wasQuoted = false
  }

  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else {
        if (char === '\n') line++
        // A CRLF inside a quoted field is one line break.
        if (char === '\r' && input[i + 1] === '\n') continue
        cell += char
      }
    } else if (char === '"' && cell.trim() === '') {
      quoted = true
      wasQuoted = true
      cell = ''
    } else if (char === ',') {
      cells.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      endRecord()
      line++
      recordLine = line
    } else {
      cell += char
    }
  }
  if (cell !== '' || cells.length > 0 || quoted) endRecord()
  return records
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

  const weight = parseNumber(cell('weight'))
  if (weight === null) return { line, reason: 'bad-weight' }
  // Converted before the checks, so the maximum applies in pounds.
  const weightLb = options.unit === 'kg' ? kgToLb(weight) : weight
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

const LB_PER_KG = 2.20462262

/** Kilograms to pounds, rounded to 0.01 lb like every stored weight. The only unit conversion in the app. */
function kgToLb(kg: number): number {
  return Math.round(kg * LB_PER_KG * 100) / 100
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
  /** The heaviest set's weight in pounds (after any kg conversion); null when the plan is empty. */
  heaviestWeightLb: number | null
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
        heaviestWeightLb: heaviestWeightLb(workouts),
        firstDate: dates[0] ?? null,
        lastDate: dates[dates.length - 1] ?? null,
      },
      clashDates: dates.filter((date) => existing.has(date)),
    },
  }
}

function heaviestWeightLb(workouts: readonly PlannedWorkout[]): number | null {
  const weights = workouts.flatMap((workout) => workout.exercises.flatMap((item) => item.sets.map((set) => set.weightLb)))
  return weights.length > 0 ? Math.max(...weights) : null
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
