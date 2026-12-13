import { useMemo, useState } from 'react'
import type { ImportRepository, ImportWorkoutsError } from '../data/index.ts'
import {
  matchImportNames,
  planWorkoutImport,
  readWorkoutImport,
  type ImportFileFailure,
  type ImportResolution,
  type ImportRowProblem,
} from '../domain/index.ts'
import { deviceClock, localDate } from './deviceClock.ts'
import { LoadError } from './LoadError.tsx'
import { Loading } from './Loading.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

/** What the import screen needs from the app. */
export type ImportDeps = {
  repository: ImportRepository
  library: ExerciseLibrary
  /** Workouts were imported: lists that include finished workouts reload. */
  onImported: () => void
  onOpenHistory: () => void
}

const problemText: Record<ImportRowProblem, string> = {
  'bad-date': 'date is not a real YYYY-MM-DD date',
  'future-date': 'date is in the future',
  'missing-exercise': 'no exercise name',
  'bad-weight': 'weight is not a number',
  'negative-weight': 'weight is negative',
  'weight-too-heavy': 'weight is too heavy',
  'bad-reps': 'reps is not a whole number of 1 or more',
  'bad-rpe': 'RPE is not 1–10 in steps of 0.5',
  'bad-warmup': 'warmup is not "yes" or empty',
}

function fileFailureText(failure: ImportFileFailure): string {
  switch (failure.kind) {
    case 'empty':
      return 'Nothing to read yet.'
    case 'missing-columns':
      return `The header row is missing: ${failure.columns.join(', ')}. The first line must name the columns (date, exercise, weight, reps, and optionally rpe, warmup, notes).`
  }
}

const importErrorText: Record<ImportWorkoutsError, string> = {
  'unknown-exercise': 'An exercise in this import is no longer in your library. Nothing was saved.',
  'invalid-input': 'The database refused a value in this import. Nothing was saved.',
  'not-signed-in': 'You are signed out. Sign in again and retry. Nothing was saved.',
  network: "Couldn't reach the server. Check your connection and try again. Nothing was saved.",
  unknown: 'The import failed. Please try again. Nothing was saved.',
}

const heading = 'text-sm font-semibold uppercase tracking-wide text-zinc-400'
const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

type SaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'failed'; error: ImportWorkoutsError }
  | { status: 'done'; workoutCount: number; setCount: number }

/**
 * Import workouts, opened from Account. Steps top to bottom: add the CSV (paste), check its rows, match
 * its exercise names to the library, preview, import. Everything is read on the device; only the
 * resulting workouts are saved.
 */
export function ImportScreen({ deps, onBack }: { deps: ImportDeps; onBack: () => void }) {
  const [text, setText] = useState('')
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const { library } = deps

  const read = useMemo(
    () => (text.trim() === '' ? null : readWorkoutImport(text, { unit: 'lb', today: localDate(deviceClock()) })),
    [text],
  )
  const checked = read?.ok ? read.checked : null

  const matches = useMemo(
    () => (checked && library.status === 'ready' ? matchImportNames(checked.names, library.exercises) : null),
    [checked, library],
  )
  const unmatched = matches?.filter((item) => item.match.kind === 'none').map((item) => item.name) ?? []

  const plan = useMemo(() => {
    if (!checked || !matches) return null
    const resolutions: Record<string, ImportResolution> = {}
    for (const { name, match } of matches) {
      if (match.kind === 'exact') resolutions[name] = { kind: 'exercise', exerciseId: match.exerciseId }
    }
    const result = planWorkoutImport(checked, resolutions)
    return result.ok && result.plan.workouts.length > 0 ? result.plan : null
  }, [checked, matches])

  async function handleImport() {
    if (!plan) return
    setSave({ status: 'saving' })
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const result = await deps.repository.importWorkouts(plan, null, timeZone)
      if (!result.ok) {
        setSave({ status: 'failed', error: result.error })
        return
      }
      setSave({ status: 'done', workoutCount: result.workoutCount, setCount: result.setCount })
      setText('')
      deps.onImported()
    } catch {
      setSave({ status: 'failed', error: 'unknown' })
    }
  }

  return (
    <div className="flex flex-col pb-6">
      <div className="flex items-center px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Account
        </button>
      </div>
      <div className="flex flex-col gap-6 px-4 pt-2">
        <h1 className="text-2xl font-bold">Import workouts</h1>

        {save.status === 'done' && (
          <div role="status" className="flex flex-col items-start gap-2 rounded-lg bg-zinc-900 p-3">
            <p className="text-sm text-emerald-400">
              Imported {save.workoutCount} {save.workoutCount === 1 ? 'workout' : 'workouts'} and {save.setCount}{' '}
              {save.setCount === 1 ? 'set' : 'sets'}.
            </p>
            <button type="button" onClick={deps.onOpenHistory} className={`${button} bg-zinc-800 text-zinc-100`}>
              View History
            </button>
          </div>
        )}

        {/* Step: Get your CSV (AI prompt, example file) slots in here. */}

        <section className="flex flex-col gap-2">
          <h2 className={heading}>Add CSV</h2>
          <p className="text-sm text-zinc-400">
            Paste a CSV with one row per set: <code className="text-zinc-300">date,exercise,weight,reps,rpe,warmup,notes</code>.
            Weights in pounds.
          </p>
          <textarea
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              if (save.status !== 'saving') setSave({ status: 'idle' })
            }}
            rows={8}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={'date,exercise,weight,reps\n2026-03-02,Barbell Squat,225,5'}
            aria-label="CSV text"
            className="rounded-lg bg-zinc-900 p-3 font-mono text-base text-zinc-100 placeholder:text-zinc-600"
          />
        </section>

        {read && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Check</h2>
            {!read.ok ? (
              <p role="alert" className="text-sm text-red-400">
                {fileFailureText(read.failure)}
              </p>
            ) : (
              <>
                <p className="text-sm text-zinc-300">
                  {read.checked.rows.length} valid {read.checked.rows.length === 1 ? 'row' : 'rows'}
                  {read.checked.badRows.length > 0 && `, ${read.checked.badRows.length} skipped`}.
                </p>
                {read.checked.badRows.length > 0 && (
                  <ul className="flex flex-col gap-1 text-sm text-amber-400">
                    {read.checked.badRows.map((row) => (
                      <li key={row.line}>
                        Line {row.line}: {problemText[row.reason]}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        {checked && checked.rows.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Match exercises</h2>
            {library.status === 'loading' && <Loading what="exercises" />}
            {library.status === 'error' && <LoadError what="your exercises" retry={library.retry} />}
            {matches &&
              (unmatched.length === 0 ? (
                <p className="text-sm text-zinc-300">All {matches.length} exercise names match your library.</p>
              ) : (
                <div role="alert" className="flex flex-col gap-1 text-sm text-red-400">
                  <p>These names don't match an exercise in your library. Rename them to the library name and paste again:</p>
                  <ul className="list-disc pl-5">
                    {unmatched.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </section>
        )}

        {plan && unmatched.length === 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Preview</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-zinc-400">Workouts</dt>
              <dd>{plan.summary.workoutCount}</dd>
              <dt className="text-zinc-400">Sets</dt>
              <dd>{plan.summary.setCount}</dd>
              <dt className="text-zinc-400">Exercises</dt>
              <dd>{plan.summary.exerciseCount}</dd>
              <dt className="text-zinc-400">Dates</dt>
              <dd>
                {plan.summary.firstDate === plan.summary.lastDate
                  ? plan.summary.firstDate
                  : `${plan.summary.firstDate} to ${plan.summary.lastDate}`}
              </dd>
            </dl>
            {save.status === 'failed' && (
              <p role="alert" className="text-sm text-red-400">
                {importErrorText[save.error]}
              </p>
            )}
            <button
              type="button"
              onClick={handleImport}
              disabled={save.status === 'saving'}
              className={`${button} bg-emerald-500 text-zinc-950`}
            >
              {save.status === 'saving' ? 'Importing…' : save.status === 'failed' ? 'Retry import' : 'Import'}
            </button>
          </section>
        )}

        {/* Past imports (with Undo) slot in here. */}
      </div>
    </div>
  )
}
