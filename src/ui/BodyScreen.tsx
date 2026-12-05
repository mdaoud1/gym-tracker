import { useState } from 'react'
import type { BodyWeight, DeleteBodyWeightResult } from '../data/index.ts'
import {
  MAX_WEIGHT_LB,
  validateBodyWeightInput,
  type BodyWeightInputFailure,
  type BodyWeightInputFailureReason,
  type BodyWeightInputField,
} from '../domain/index.ts'
import { BodyWeightChart } from './BodyWeightChart.tsx'
import { deviceClock, localDate } from './deviceClock.ts'
import { setInputClass, toNumber } from './setDraft.ts'
import type { BodyWeights } from './useBodyWeights.ts'

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

const FAILURE_TEXT: Record<BodyWeightInputField, Partial<Record<BodyWeightInputFailureReason, string>>> = {
  weight: { outOfRange: `Enter more than 0, up to ${MAX_WEIGHT_LB} lb`, tooManyDecimals: 'Up to 2 decimals' },
  measuredOn: { notADate: 'Pick a date', inFuture: "Can't log a future date" },
}

function failureText(failures: readonly BodyWeightInputFailure[], field: BodyWeightInputField): string | null {
  const failure = failures.find((candidate) => candidate.field === field)
  return failure ? (FAILURE_TEXT[field][failure.reason] ?? 'Invalid') : null
}

/** `YYYY-MM-DD` read as that calendar day (local midnight), for display only. */
function calendarDay(measuredOn: string): Date {
  return new Date(Number(measuredOn.slice(0, 4)), Number(measuredOn.slice(5, 7)) - 1, Number(measuredOn.slice(8, 10)))
}

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const formatDay = (measuredOn: string) => dateFormat.format(calendarDay(measuredOn))

/** Body weight: log a weigh-in for a date, then the entries newest first. Never used in lift metrics. */
export function BodyScreen({ bodyWeights }: { bodyWeights: BodyWeights }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Body weight</h1>
      {bodyWeights.status === 'loading' && <p className="text-zinc-400">Loading body weights…</p>}
      {bodyWeights.status === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load your body weights. Check your connection and try again.
          </p>
          <button type="button" onClick={bodyWeights.retry} className={`${button} bg-zinc-800`}>
            Retry
          </button>
        </div>
      )}
      {bodyWeights.status === 'ready' && (
        <>
          <LogForm entries={bodyWeights.entries} save={bodyWeights.save} />
          <BodyWeightChart entries={bodyWeights.entries} />
          <EntryList entries={bodyWeights.entries} remove={bodyWeights.remove} />
        </>
      )}
    </div>
  )
}

function LogForm({
  entries,
  save,
}: {
  entries: readonly BodyWeight[]
  save: (measuredOn: string, weightLb: number) => Promise<{ ok: boolean }>
}) {
  // Read at render, so an app left open overnight defaults to the new day.
  const today = localDate(deviceClock())
  const latest = entries.reduce<BodyWeight | null>(
    (newest, entry) => (newest === null || entry.measuredOn > newest.measuredOn ? entry : newest),
    null,
  )
  // null = untouched: the date follows today and the weight follows the latest entry.
  const [typedDate, setTypedDate] = useState<string | null>(null)
  const [typedWeight, setTypedWeight] = useState<string | null>(null)
  const [failures, setFailures] = useState<BodyWeightInputFailure[]>([])
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)

  const measuredOn = typedDate ?? today
  const weight = typedWeight ?? (latest ? String(latest.weightLb) : '')
  const existing = entries.find((entry) => entry.measuredOn === measuredOn)
  const dateError = failureText(failures, 'measuredOn')
  const weightError = failureText(failures, 'weight')

  function change(field: BodyWeightInputField, value: string) {
    if (field === 'measuredOn') setTypedDate(value)
    else setTypedWeight(value)
    setFailures((current) => current.filter((failure) => failure.field !== field))
    setSaveFailed(false)
  }

  async function submit() {
    const input = { measuredOn, weightLb: toNumber(weight) }
    const validation = validateBodyWeightInput(input, today)
    if (!validation.ok) {
      setFailures(validation.failures)
      return
    }
    setSaving(true)
    setSaveFailed(false)
    const result = await save(input.measuredOn, input.weightLb).catch(() => ({ ok: false }))
    setSaving(false)
    // On failure everything typed stays, so Save again retries.
    setSaveFailed(!result.ok)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      className="flex flex-col gap-2 rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-800"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-zinc-400">Date</span>
          <input
            type="date"
            max={today}
            required
            aria-invalid={dateError !== null}
            value={measuredOn}
            onChange={(event) => change('measuredOn', event.target.value)}
            className={`${setInputClass} appearance-none`}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-zinc-400">Body weight (lb)</span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-invalid={weightError !== null}
            value={weight}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change('weight', event.target.value)}
            className={setInputClass}
          />
        </label>
      </div>
      {(dateError || weightError) && (
        <p className="text-xs text-red-400">{[dateError, weightError].filter(Boolean).join(' · ')}</p>
      )}
      {existing && (
        <p className="text-xs text-amber-400">
          Replaces the entry on {formatDay(existing.measuredOn)} ({existing.weightLb} lb).
        </p>
      )}
      {saveFailed && (
        <p role="alert" className="text-xs text-red-400">
          Couldn't save. Check your connection and tap Save to try again.
        </p>
      )}
      <button type="submit" disabled={saving} className={`${button} bg-emerald-500 text-zinc-950`}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  )
}

function EntryList({
  entries,
  remove,
}: {
  entries: readonly BodyWeight[]
  remove: (id: string) => Promise<DeleteBodyWeightResult>
}) {
  if (entries.length === 0) return <p className="text-zinc-400">No body weights yet. Log one above.</p>
  const newestFirst = [...entries].sort((a, b) => (a.measuredOn < b.measuredOn ? 1 : a.measuredOn > b.measuredOn ? -1 : 0))
  return (
    <ul className="flex flex-col gap-2">
      {newestFirst.map((entry) => (
        <EntryRow key={entry.measuredOn} entry={entry} remove={remove} />
      ))}
    </ul>
  )
}

/** One entry; Delete asks for an inline confirmation first, and a failed delete shows inline with a retry. */
function EntryRow({ entry, remove }: { entry: BodyWeight; remove: (id: string) => Promise<DeleteBodyWeightResult> }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)

  async function confirmDelete() {
    if (deleting) return
    setDeleting(true)
    setFailed(false)
    const result = await remove(entry.id).catch(() => ({ ok: false }))
    // On success the row unmounts; only a failure needs state.
    if (!result.ok) {
      setDeleting(false)
      setFailed(true)
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg bg-zinc-900 px-3 py-2 ring-1 ring-zinc-800">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm text-zinc-400">{formatDay(entry.measuredOn)}</span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-semibold">{entry.weightLb} lb</span>
          {!confirming && (
            <button
              type="button"
              aria-label={`Delete ${formatDay(entry.measuredOn)}`}
              onClick={() => setConfirming(true)}
              className="min-h-11 min-w-11 rounded-lg px-2 text-sm font-semibold text-red-400"
            >
              Delete
            </button>
          )}
        </span>
      </div>
      {confirming && (
        <div role="alertdialog" aria-label="Delete body weight" className="flex flex-col gap-2">
          <p className="text-sm">
            Delete {entry.weightLb} lb on {formatDay(entry.measuredOn)}?
          </p>
          {failed && (
            <p role="alert" className="text-xs text-red-400">
              Couldn't delete. Check your connection and tap Delete to try again.
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setConfirming(false)
                setFailed(false)
              }}
              className={`${button} flex-1 bg-zinc-800`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className={`${button} flex-1 bg-red-500 text-zinc-950`}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
