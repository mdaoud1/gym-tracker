import { useState } from 'react'
import type { EditSetResult, WorkoutSet } from '../data/index.ts'
import type { SetInput, SetInputFailure } from '../domain/index.ts'
import { failureText, setInputClass, toNumber } from './setInputShared.ts'

type Draft = { weight: string; reps: string; rpe: string; isWarmup: boolean }

/** Inline editor for a logged set: weight, reps, RPE, warm-up, with Save, Cancel and Delete. */
export function SetEditor({
  set,
  onSave,
  onDelete,
  onClose,
}: {
  set: WorkoutSet
  onSave: (input: SetInput) => EditSetResult
  onDelete: () => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Draft>({
    weight: String(set.weightLb),
    reps: String(set.reps),
    rpe: set.rpe === null ? '' : String(set.rpe),
    isWarmup: set.isWarmup,
  })
  const [failures, setFailures] = useState<SetInputFailure[]>([])

  function change(fields: Partial<Draft>) {
    setDraft({ ...draft, ...fields })
    setFailures(failures.filter((failure) => !(failure.field in fields)))
  }

  function save() {
    const result = onSave({
      weightLb: toNumber(draft.weight),
      reps: toNumber(draft.reps),
      rpe: draft.rpe.trim() === '' ? null : toNumber(draft.rpe),
      isWarmup: draft.isWarmup,
    })
    if (result.ok) onClose()
    else setFailures(result.failures)
  }

  const weightError = failureText(failures, 'weight')
  const repsError = failureText(failures, 'reps')
  const rpeError = failureText(failures, 'rpe')

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-zinc-950/60 p-2 ring-1 ring-zinc-700">
      <p className="text-xs font-semibold text-zinc-400">Edit set {set.setNumber}</p>
      <div className="grid grid-cols-4 items-end gap-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-zinc-400">lb</span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-invalid={weightError !== null}
            value={draft.weight}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change({ weight: event.target.value })}
            className={setInputClass}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-zinc-400">Reps</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            aria-invalid={repsError !== null}
            value={draft.reps}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change({ reps: event.target.value })}
            className={setInputClass}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-zinc-400">RPE</span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            placeholder="–"
            aria-invalid={rpeError !== null}
            value={draft.rpe}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change({ rpe: event.target.value })}
            className={setInputClass}
          />
        </label>
        <button
          type="button"
          aria-pressed={draft.isWarmup}
          onClick={() => change({ isWarmup: !draft.isWarmup })}
          className={`min-h-11 rounded-lg px-1 text-xs font-semibold ${
            draft.isWarmup ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
          }`}
        >
          Warm-up
        </button>
      </div>
      {(weightError || repsError || rpeError) && (
        <p className="text-xs text-red-400">{[weightError, repsError, rpeError].filter(Boolean).join(' · ')}</p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            onDelete()
            onClose()
          }}
          className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-red-400"
        >
          Delete
        </button>
        <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-4 text-sm font-semibold">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          className="min-h-11 flex-1 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-zinc-950"
        >
          Save
        </button>
      </div>
    </div>
  )
}
