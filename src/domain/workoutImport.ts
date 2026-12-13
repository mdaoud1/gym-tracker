// Workout import: reads a CSV in the import format (one row per set:
// `date,exercise,weight,reps,rpe,warmup,notes`) and plans the finished workouts it becomes.
// Two steps: Read (CSV text → checked rows) and Plan (checked rows + a resolution per name → workouts).
// Pure and clock-free: the caller passes today's local date.

import { byName } from './positions.ts'
import { MIN_WEIGHT_LB, validateSetInput } from './setInput.ts'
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
  | 'weight-too-precise'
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
  // Converted before the checks, so the maximum applies in pounds (and kg needs no decimal limit).
  const weightLb = options.unit === 'kg' ? kgToLb(weight) : weight

  const reps = parseNumber(cell('reps'))
  if (reps === null) return { line, reason: 'bad-reps' }
  const rpe = cell('rpe') === '' ? null : parseNumber(cell('rpe'))
  if (rpe === null && cell('rpe') !== '') return { line, reason: 'bad-rpe' }

  // The logger's own rules, so an imported set is exactly as valid as a logged one.
  const validation = validateSetInput({ weightLb, reps, rpe, isWarmup: false })
  if (!validation.ok) {
    const failure = validation.failures[0]
    if (failure?.field === 'weight') {
      if (failure.reason === 'tooManyDecimals') return { line, reason: 'weight-too-precise' }
      return { line, reason: weightLb < MIN_WEIGHT_LB ? 'negative-weight' : 'weight-too-heavy' }
    }
    return { line, reason: failure?.field === 'rpe' ? 'bad-rpe' : 'bad-reps' }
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

/**
 * What a name in the file becomes: a library exercise (built-in or the user's own custom), or `skip`
 * (its sets are left out). Several names may resolve to the same exercise.
 */
export type ImportResolution = { kind: 'exercise'; exerciseId: string } | { kind: 'skip' }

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

  // A date whose every name is skipped plans no workout.
  const workouts = dates
    .map((date) => planWorkout(date, rowsByDate.get(date) ?? [], resolutions))
    .filter((workout) => workout.exercises.length > 0)
  const plannedDates = workouts.map((workout) => workout.date)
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
        firstDate: plannedDates[0] ?? null,
        lastDate: plannedDates[plannedDates.length - 1] ?? null,
      },
      clashDates: plannedDates.filter((date) => existing.has(date)),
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
    if (!resolution || resolution.kind === 'skip') continue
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

/**
 * How a name in the file matches the library. `exact`: equal ignoring case, spacing and punctuation
 * (resolved automatically). `suggested`: the closest exercise by shared words, for the user to confirm.
 * `none`: no exercise shares a word with it.
 */
export type ImportMatch =
  | { kind: 'exact'; exerciseId: string }
  | { kind: 'suggested'; exerciseId: string }
  | { kind: 'none' }

export type ImportNameMatch = { name: string; match: ImportMatch }

/** A library exercise as the matcher sees it: searchable, and whether it is built-in or the user's own. */
export type ImportLibraryExercise = SearchableExercise & { isBuiltIn: boolean }

/**
 * Suggests a library exercise for each distinct name. Only active exercises are offered (built-in and
 * the user's own; archived never). Exact matches win; otherwise names are compared as words after
 * normalising: lowercase, punctuation and extra spaces removed, plurals made singular and common
 * shorthand expanded (DB → dumbbell, BB → barbell, OHP → overhead press, …). The suggestion shares the
 * most words with the name. Ties go to a barbell exercise when the name names no equipment ("Squat" →
 * Barbell Squat), then to the exercise with fewer other words, then to the user's own exercise, then by
 * name and id, so input order never matters. An exact tie between a custom and a built-in goes to the custom.
 */
export function matchImportNames(
  names: readonly ImportName[],
  exercises: readonly ImportLibraryExercise[],
): ImportNameMatch[] {
  // The user's own exercises come first, so they win a tie with a built-in of the same name.
  const active = exercises
    .filter((exercise) => exercise.archivedAt === null)
    .sort((a, b) => Number(a.isBuiltIn) - Number(b.isBuiltIn) || byName(a, b))
  const byKey = new Map<string, string>()
  for (const exercise of active) {
    const key = exactKey(exercise.name)
    if (!byKey.has(key)) byKey.set(key, exercise.id)
  }
  const candidates = active.map((exercise) => ({ id: exercise.id, words: matchWords(exercise.name) }))

  return names.map(({ name }) => {
    const exerciseId = byKey.get(exactKey(name))
    if (exerciseId !== undefined) return { name, match: { kind: 'exact', exerciseId } }
    const words = matchWords(name)
    const preferBarbell = ![...words].some((word) => EQUIPMENT_WORDS.has(word))
    const suggestion = bestCandidate(words, preferBarbell, candidates)
    return { name, match: suggestion === null ? { kind: 'none' } : { kind: 'suggested', exerciseId: suggestion } }
  })
}

/** A name with case, spacing and punctuation removed. */
function exactKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

// Shorthand and common misspellings in workout logs, expanded before comparing words.
const ABBREVIATIONS: Readonly<Record<string, string>> = {
  db: 'dumbbell',
  dbs: 'dumbbell',
  dumbell: 'dumbbell',
  dumbells: 'dumbbell',
  bb: 'barbell',
  kb: 'kettlebell',
  ez: 'ez bar',
  ohp: 'overhead press',
  rdl: 'romanian deadlift',
  sldl: 'stiff legged deadlift',
  bw: 'bodyweight',
  ext: 'extension',
  inc: 'incline',
  dec: 'decline',
  bp: 'bench press',
  pullup: 'pull up',
  pullups: 'pull up',
  chinup: 'chin up',
  chinups: 'chin up',
  pushup: 'push up',
  pushups: 'push up',
  situp: 'sit up',
  situps: 'sit up',
}

// Words too common to say two names are the same exercise.
const FILLER_WORDS = new Set(['with', 'and', 'on', 'the', 'a', 'of', 'to', 'in', 'grip'])

// Equipment words. Logs usually leave out "barbell", so a name without any of these reads as barbell.
const EQUIPMENT_WORDS = new Set(['barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'smith', 'band', 'ez', 'bodyweight', 'ball', 'plate', 'lever', 'sled'])

/**
 * The words that identify a name: normalised single words plus each adjacent pair joined, so
 * "push downs" and "pushdown" share a word.
 */
function matchWords(name: string): Set<string> {
  const words = name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .filter((word) => word !== '')
    .flatMap((word) => (ABBREVIATIONS[word] ?? word).split(' '))
    .map(singular)
    .filter((word) => !FILLER_WORDS.has(word))
  const joined = words.slice(1).map((word, index) => singular(`${words[index]}${word}`))
  return new Set([...words, ...joined])
}

/** A plural word made singular (presses → press, curls → curl, flies → fly); others unchanged. */
function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (word.length > 4 && /(ss|sh|ch|x)es$/.test(word)) return word.slice(0, -2)
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1)
  return word
}

/**
 * The candidate sharing the most words with `words`; ties go to a barbell exercise when `preferBarbell`,
 * then to fewest unshared words, then list order.
 */
function bestCandidate(
  words: ReadonlySet<string>,
  preferBarbell: boolean,
  candidates: readonly { id: string; words: ReadonlySet<string> }[],
): string | null {
  let best: { id: string; shared: number; barbell: number; extra: number } | null = null
  for (const candidate of candidates) {
    let shared = 0
    for (const word of candidate.words) if (words.has(word)) shared++
    if (shared === 0) continue
    const barbell = preferBarbell && candidate.words.has('barbell') ? 1 : 0
    const extra = candidate.words.size - shared
    if (
      !best ||
      shared > best.shared ||
      (shared === best.shared && (barbell > best.barbell || (barbell === best.barbell && extra < best.extra)))
    ) {
      best = { id: candidate.id, shared, barbell, extra }
    }
  }
  return best?.id ?? null
}

/**
 * Resolves every name, or reports the ones still open. A user's choice (an exercise, or skip) wins; else
 * an exact match resolves the name by itself. A suggestion counts only once the user confirms it (as a
 * choice), so nothing is imported on a guess.
 */
export function resolveImportNames(
  matches: readonly ImportNameMatch[],
  choices: ImportResolutions,
): { resolutions: ImportResolutions; unresolvedNames: string[] } {
  const resolutions: Record<string, ImportResolution> = {}
  const unresolvedNames: string[] = []
  for (const { name, match } of matches) {
    const choice = Object.hasOwn(choices, name) ? choices[name] : undefined
    if (choice) resolutions[name] = choice
    else if (match.kind === 'exact') resolutions[name] = { kind: 'exercise', exerciseId: match.exerciseId }
    else unresolvedNames.push(name)
  }
  return { resolutions, unresolvedNames }
}
