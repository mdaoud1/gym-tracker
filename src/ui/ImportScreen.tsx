import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ImportRecord, ImportRepository, ImportWorkoutsError, UndoImportError } from '../data/index.ts'
import {
  matchImportNames,
  planWorkoutImport,
  readWorkoutImport,
  resolveImportNames,
  type BadImportRow,
  type ImportFileFailure,
  type ImportRowProblem,
} from '../domain/index.ts'
import { calendarDayUtc } from './calendarDay.ts'
import { deviceClock, localDate } from './deviceClock.ts'
import { LoadError } from './LoadError.tsx'
import { ImportMatchStep, type ImportChoices } from './ImportMatchStep.tsx'
import aiPrompt from './importAssets/ai-prompt.txt?raw'
import exampleCsv from './importAssets/example-workouts.csv?raw'
import { Loading } from './Loading.tsx'
import { saveFile } from './saveFile.ts'
import { shortDate } from './shortDate.ts'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

export type ExistingWorkoutDates =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; dates: readonly string[] }

/** What the import screen needs from the app. */
export type ImportDeps = {
  repository: ImportRepository
  library: ExerciseLibrary
  /** Local `YYYY-MM-DD` dates of the user's finished workouts, for the clash warning. */
  existingWorkoutDates: ExistingWorkoutDates
  /** Workouts were imported or undone: lists that include finished workouts reload. */
  onWorkoutsChanged: () => void
  onOpenHistory: () => void
}

const problemText: Record<ImportRowProblem, string> = {
  'bad-date': 'date is not a real YYYY-MM-DD date',
  'future-date': 'date is in the future',
  'missing-exercise': 'no exercise name',
  'bad-weight': 'weight is not a number',
  'negative-weight': 'weight is negative',
  'weight-too-heavy': 'weight is too heavy',
  'weight-too-precise': 'weight has more than 2 decimals',
  'bad-reps': 'reps is not a whole number of 1 or more',
  'bad-rpe': 'RPE is not 1–10 in steps of 0.5',
  'bad-warmup': 'warmup is not "yes" or empty',
}

function fileFailureText(failure: ImportFileFailure): string {
  switch (failure.kind) {
    case 'empty':
      return 'Nothing to read yet.'
    case 'no-header':
      return 'The first line must name the columns: date, exercise, weight, reps (and optionally rpe, warmup, notes). Add that header line and try again.'
    case 'missing-columns':
      return `The header row is missing: ${failure.columns.join(', ')}. The first line must name the columns (date, exercise, weight, reps, and optionally rpe, warmup, notes).`
    case 'no-valid-rows':
      return failure.badRows.length === 0
        ? 'The file has a header but no set rows.'
        : 'No valid rows left to import. Fix the rows below and try again.'
    case 'too-many-sets':
      return `This file has ${failure.setCount.toLocaleString()} sets; one import takes up to ${failure.limit.toLocaleString()}. Split it into smaller files (for example by year) and import each.`
  }
}

const importErrorText: Record<ImportWorkoutsError, string> = {
  'unknown-exercise': 'An exercise in this import is no longer in your library. Nothing was saved.',
  'invalid-input': 'The database refused a value in this import. Nothing was saved.',
  'not-signed-in': 'You are signed out. Sign in again and retry. Nothing was saved.',
  network: "Couldn't reach the server. Check your connection and try again. Nothing was saved.",
  unknown: 'The import failed. Please try again. Nothing was saved.',
}

const undoErrorText: Record<UndoImportError, string> = {
  'not-found': 'This import is already gone.',
  'not-signed-in': "Couldn't undo the import. Sign in again and retry.",
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: "Couldn't undo the import. Please try again.",
}

/** `YYYY-MM-DD` as a short date, e.g. "Mar 2", never shifted by the device's time zone. */
function shortCalendarDate(date: string): string {
  return new Date(calendarDayUtc(date)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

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
  // The chosen file's name; null when the CSV was pasted (or the text was edited after choosing).
  const [sourceName, setSourceName] = useState<string | null>(null)
  const [fileError, setFileError] = useState(false)
  const [inKg, setInKg] = useState(false)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const { library } = deps

  const read = useMemo(
    () => (text.trim() === '' ? null : readWorkoutImport(text, { unit: inKg ? 'kg' : 'lb', today: localDate(deviceClock()) })),
    [text, inKg],
  )
  const checked = read?.ok ? read.checked : null

  const matches = useMemo(
    () => (checked && library.status === 'ready' ? matchImportNames(checked.names, library.exercises) : null),
    [checked, library],
  )
  // Decisions per name survive re-checks (kg switch, edits) and a failed import; a success clears them.
  const [choices, setChoices] = useState<ImportChoices>({})
  const resolutions = useMemo(() => {
    if (!matches) return null
    const resolved = resolveImportNames(matches, choices)
    return resolved.unresolvedNames.length === 0 ? resolved.resolutions : null
  }, [matches, choices])

  // The clash warning needs the dates of existing workouts; Import waits until they are known.
  const existingDates = deps.existingWorkoutDates.status === 'ready' ? deps.existingWorkoutDates.dates : null
  const plan = useMemo(() => {
    if (!checked || !resolutions) return null
    const result = planWorkoutImport(checked, resolutions, existingDates ?? [])
    return result.ok ? result.plan : null
  }, [checked, resolutions, existingDates])

  const pastImports = usePastImports(deps.repository)

  function changeText(next: string, chosenFile: string | null) {
    setText(next)
    setSourceName(chosenFile)
    setFileError(false)
    if (save.status !== 'saving') setSave({ status: 'idle' })
  }

  async function chooseFile(file: File | undefined) {
    if (!file) return
    try {
      // Read on the device; the file itself is never uploaded.
      changeText(await file.text(), file.name)
    } catch {
      setFileError(true)
    }
  }

  async function handleImport() {
    if (!plan) return
    setSave({ status: 'saving' })
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const result = await deps.repository.importWorkouts(plan, sourceName, timeZone)
      if (!result.ok) {
        setSave({ status: 'failed', error: result.error })
        return
      }
      setSave({ status: 'done', workoutCount: result.workoutCount, setCount: result.setCount })
      setText('')
      setSourceName(null)
      setChoices({})
      deps.onWorkoutsChanged()
      pastImports.reload()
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

        <GetYourCsvStep />

        <section className="flex flex-col gap-2">
          <h2 className={heading}>Add CSV</h2>
          <p className="text-sm text-zinc-400">
            A CSV with one row per set: <code className="text-zinc-300">date,exercise,weight,reps,rpe,warmup,notes</code>.
          </p>
          <label className={`${button} flex cursor-pointer items-center justify-center self-start bg-zinc-800 text-zinc-100`}>
            Choose file
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="sr-only"
              onChange={(event) => {
                void chooseFile(event.target.files?.[0])
                // Choosing the same file again still fires a change.
                event.target.value = ''
              }}
            />
          </label>
          {sourceName && <p className="text-sm text-zinc-300">Read {sourceName}. You can still edit the text below.</p>}
          {fileError && (
            <p role="alert" className="text-sm text-red-400">
              Couldn't read that file. Choose a .csv or text file, or paste the text instead.
            </p>
          )}
          <textarea
            value={text}
            onChange={(event) => changeText(event.target.value, null)}
            rows={8}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={'Or paste here:\ndate,exercise,weight,reps\n2026-03-02,Barbell Squat,225,5'}
            aria-label="CSV text"
            className="rounded-lg bg-zinc-900 p-3 font-mono text-base text-zinc-100 placeholder:text-zinc-600"
          />
          <label className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-zinc-900 px-3">
            <span className="flex flex-col py-2">
              <span className="text-sm font-semibold">This file is in kg</span>
              <span className="text-xs text-zinc-400">
                {inKg ? 'Weights are converted to pounds on import.' : 'Off: weights are read as pounds.'}
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={inKg}
              onChange={(event) => {
                setInKg(event.target.checked)
                if (save.status !== 'saving') setSave({ status: 'idle' })
              }}
              className="h-6 w-6 shrink-0 accent-emerald-500"
            />
          </label>
        </section>

        {read && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Check</h2>
            {!read.ok && (
              <p role="alert" className="text-sm text-red-400">
                {fileFailureText(read.failure)}
              </p>
            )}
            {read.ok && (
              <p className="text-sm text-zinc-300">
                {plural(read.checked.rows.length, 'valid row', 'valid rows')}
                {read.checked.badRows.length > 0 && `, ${read.checked.badRows.length} skipped`}.
              </p>
            )}
            {read.ok &&
              read.checked.warnings.map((warning) => (
                <p key={warning.kind} className="text-sm text-amber-400">
                  Ignored {warning.columns.length === 1 ? 'column' : 'columns'}: {warning.columns.join(', ')}.
                </p>
              ))}
            <BadRowList badRows={read.ok ? read.checked.badRows : read.failure.kind === 'no-valid-rows' ? read.failure.badRows : []} />
          </section>
        )}

        {checked && checked.rows.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Match exercises</h2>
            {library.status === 'loading' && <Loading what="exercises" />}
            {library.status === 'error' && <LoadError what="your exercises" retry={library.retry} />}
            {matches && library.status === 'ready' && (
              <ImportMatchStep
                names={checked.names}
                matches={matches}
                choices={choices}
                library={library}
                onChoose={(name, choice) => {
                  setChoices((current) => {
                    const next = { ...current }
                    if (choice === null) delete next[name]
                    else next[name] = choice
                    return next
                  })
                  if (save.status === 'failed') setSave({ status: 'idle' })
                }}
              />
            )}
          </section>
        )}

        {plan && plan.workouts.length === 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Preview</h2>
            <p className="text-sm text-amber-400">Every name is skipped, so there is nothing to import.</p>
          </section>
        )}

        {plan && plan.workouts.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={heading}>Preview</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-zinc-400">Workouts</dt>
              <dd>{plan.summary.workoutCount}</dd>
              <dt className="text-zinc-400">Sets</dt>
              <dd>{plan.summary.setCount}</dd>
              <dt className="text-zinc-400">Exercises</dt>
              <dd>{plan.summary.exerciseCount}</dd>
              {plan.summary.heaviestWeightLb !== null && (
                <>
                  <dt className="text-zinc-400">Heaviest set</dt>
                  <dd>
                    {plan.summary.heaviestWeightLb} lb{inKg && ' (converted from kg)'}
                  </dd>
                </>
              )}
              <dt className="text-zinc-400">Dates</dt>
              <dd>
                {plan.summary.firstDate === plan.summary.lastDate
                  ? plan.summary.firstDate
                  : `${plan.summary.firstDate} to ${plan.summary.lastDate}`}
              </dd>
            </dl>
            {plan.clashDates.length > 0 && (
              <div role="alert" className="flex flex-col gap-1 rounded-lg bg-amber-950/40 p-3 text-sm text-amber-300">
                <p>
                  {plan.clashDates.length === 1 ? 'This date already has' : 'These dates already have'} a workout in the app.
                  Importing adds another workout on {plan.clashDates.length === 1 ? 'it' : 'each'}:
                </p>
                <ul className="list-disc pl-5">
                  {plan.clashDates.map((date) => (
                    <li key={date}>{shortCalendarDate(date)}</li>
                  ))}
                </ul>
              </div>
            )}
            {deps.existingWorkoutDates.status === 'loading' && <Loading what="your workouts to check for clashing dates" />}
            {deps.existingWorkoutDates.status === 'error' && (
              <LoadError what="your workouts to check for clashing dates" retry={deps.existingWorkoutDates.retry} />
            )}
            {save.status === 'failed' && (
              <p role="alert" className="text-sm text-red-400">
                {importErrorText[save.error]}
              </p>
            )}
            <button
              type="button"
              onClick={handleImport}
              disabled={save.status === 'saving' || existingDates === null}
              className={`${button} bg-emerald-500 text-zinc-950`}
            >
              {save.status === 'saving' ? 'Importing…' : save.status === 'failed' ? 'Retry import' : 'Import'}
            </button>
          </section>
        )}

        <PastImportsSection
          pastImports={pastImports}
          onUndone={() => {
            pastImports.reload()
            deps.onWorkoutsChanged()
          }}
          undo={(importId) => deps.repository.undo(importId)}
        />
      </div>
    </div>
  )
}

/**
 * Get your CSV: the prompt to give an AI chat with the old log, how to copy from iPhone Notes and get
 * the result back, and an example file. Copy falls back to selectable text where the clipboard API is
 * missing (a phone over plain http).
 */
function GetYourCsvStep() {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'show'>('idle')
  const [downloadFailed, setDownloadFailed] = useState(false)

  async function copyPrompt() {
    try {
      if (!navigator.clipboard) throw new Error('no clipboard')
      await navigator.clipboard.writeText(aiPrompt)
      setCopy('copied')
    } catch {
      setCopy('show')
    }
  }

  async function downloadExample() {
    setDownloadFailed(false)
    try {
      await saveFile(new File([exampleCsv], 'example-workouts.csv', { type: 'text/csv' }))
    } catch {
      setDownloadFailed(true)
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className={heading}>Get your CSV</h2>
      <p className="text-sm text-zinc-400">
        Give your old log (spreadsheet, notes, PDF or photos) to ChatGPT, Claude or Gemini with this prompt. It turns the
        log into the CSV this screen reads.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copyPrompt} className={`${button} bg-emerald-500 text-zinc-950`}>
          {copy === 'copied' ? 'Prompt copied' : 'Copy AI prompt'}
        </button>
        <button type="button" onClick={downloadExample} className={`${button} bg-zinc-800 text-zinc-100`}>
          Download example CSV
        </button>
      </div>
      {copy === 'copied' && (
        <p role="status" className="text-sm text-emerald-400">
          Copied. Paste it into the AI chat, then add your log.
        </p>
      )}
      {copy === 'show' && (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-amber-400">Copying isn't available here. Select the prompt below and copy it.</p>
          <textarea
            readOnly
            value={aiPrompt}
            rows={10}
            aria-label="AI prompt"
            onFocus={(event) => event.target.select()}
            className="rounded-lg bg-zinc-900 p-3 font-mono text-sm text-zinc-100"
          />
        </div>
      )}
      {downloadFailed && (
        <p role="alert" className="text-sm text-red-400">
          Couldn't save the example file. Try again.
        </p>
      )}
      <details className="rounded-lg bg-zinc-900 p-3 text-sm text-zinc-300">
        <summary className="min-h-11 cursor-pointer content-center font-semibold text-zinc-100">How to copy from iPhone Notes</summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
          <li>Notes has no export: open the note, tap and hold the text, then Select All and Copy.</li>
          <li>Paste it into the AI chat after the prompt. For several notes, paste them one after another. Unlock locked notes first.</li>
          <li>
            Getting the CSV back: if the AI gives a file, tap it, then Share and Save to Files, and use Choose file below. If
            it shows a code block, copy the block and paste it below.
          </li>
        </ul>
      </details>
    </section>
  )
}

function BadRowList({ badRows }: { badRows: readonly BadImportRow[] }) {
  if (badRows.length === 0) return null
  return (
    <ul className="flex flex-col gap-1 text-sm text-amber-400">
      {badRows.map((row) => (
        <li key={row.line}>
          Line {row.line}: {problemText[row.reason]}
        </li>
      ))}
    </ul>
  )
}

type PastImports =
  | { status: 'loading'; reload: () => void }
  | { status: 'error'; reload: () => void }
  | { status: 'ready'; records: ImportRecord[]; reload: () => void }

/** The user's past imports, newest first; `reload` fetches them again (keeping the list on screen). */
function usePastImports(repository: ImportRepository): PastImports {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; records: ImportRecord[] }>({
    status: 'loading',
  })
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let active = true
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }))
    repository
      .list()
      .then((records) => active && setState({ status: 'ready', records }))
      .catch(() => active && setState({ status: 'error' }))
    return () => {
      active = false
    }
  }, [repository, attempt])

  return { ...state, reload }
}

function PastImportsSection({
  pastImports,
  undo,
  onUndone,
}: {
  pastImports: PastImports
  undo: (importId: string) => Promise<{ ok: true } | { ok: false; error: UndoImportError }>
  onUndone: () => void
}) {
  if (pastImports.status === 'ready' && pastImports.records.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className={heading}>Past imports</h2>
      {pastImports.status === 'loading' && <Loading what="past imports" />}
      {pastImports.status === 'error' && <LoadError what="your past imports" retry={pastImports.reload} />}
      {pastImports.status === 'ready' && (
        <ul className="flex flex-col gap-2">
          {pastImports.records.map((record) => (
            <PastImportRow key={record.id} record={record} undo={undo} onUndone={onUndone} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** One past import with Undo behind an inline confirmation. */
function PastImportRow({
  record,
  undo,
  onUndone,
}: {
  record: ImportRecord
  undo: (importId: string) => Promise<{ ok: true } | { ok: false; error: UndoImportError }>
  onUndone: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const [error, setError] = useState<UndoImportError | null>(null)

  async function confirmUndo() {
    if (undoing) return
    setUndoing(true)
    setError(null)
    try {
      const result = await undo(record.id)
      // Already gone counts as undone: the list reloads without it.
      if (result.ok || result.error === 'not-found') {
        onUndone()
        return
      }
      setError(result.error)
    } catch {
      setError('unknown')
    }
    setUndoing(false)
  }

  const workouts = plural(record.workoutCount, 'workout', 'workouts')
  return (
    <li className="flex flex-col gap-3 rounded-lg bg-zinc-900 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{record.sourceName ?? 'Pasted'}</p>
          <p className="text-sm text-zinc-400">
            {shortDate(record.createdAt)} · {workouts} · {plural(record.setCount, 'set', 'sets')}
          </p>
        </div>
        {!confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${button} shrink-0 bg-zinc-800 text-red-400`}
          >
            Undo
          </button>
        )}
      </div>
      {confirming && (
        <div role="alertdialog" aria-label="Undo import" className="flex flex-col gap-3">
          <p className="text-sm">
            Delete the {workouts} from this import? Any edits made to them since are lost too. Exercises you created
            stay in your library.
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {undoErrorText[error]}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirming(false)
                setError(null)
              }}
              disabled={undoing}
              className={`${button} flex-1 bg-zinc-800`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmUndo}
              disabled={undoing}
              className={`${button} flex-1 bg-red-500 text-zinc-950`}
            >
              {undoing ? 'Undoing…' : 'Undo import'}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
