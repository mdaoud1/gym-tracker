import { useState } from 'react'
import type { EditSetResult, LogSetResult, WorkoutExercise, WriteTarget } from '../data/index.ts'
import {
  prefillSet,
  type LastTime,
  type SetSummary,
  stepWeight,
  type SetInput,
  type SetInputFailure,
  type SetInputField,
} from '../domain/index.ts'
import { SetEditor } from './SetEditor.tsx'
import { failureText, setInputClass as input, toNumber } from './setInputShared.ts'
import { NotSavedMarker } from './saveStatus.tsx'
import { iconButton } from './splitShared.tsx'

/** The Last time and Heaviest ever lines of an exercise. */
export type ExerciseHistoryLines = { lastTime: LastTime | null; heaviestEver: SetSummary | null }

/** A short local date, e.g. "Mar 1" (with the year when it isn't this year). */
function shortDate(iso: string): string {
  const date = new Date(iso)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** "Last time" and "Heaviest ever"; "First time" when there's no history. Nothing while loading (null). */
function HistoryLines({ lines }: { lines: ExerciseHistoryLines | null }) {
  if (lines === null) return null
  const { lastTime, heaviestEver } = lines
  return (
    <div className="flex flex-col gap-0.5 text-sm text-zinc-400 tabular-nums">
      <p>
        <span className="font-semibold text-zinc-300">Last time</span>{' '}
        {lastTime === null ? (
          'First time'
        ) : (
          <>
            {shortDate(lastTime.workoutStartedAt)}:{' '}
            {lastTime.sets.map((set, index) => (
              <span key={set.id} className={set.isWarmup ? 'text-zinc-600' : 'text-zinc-200'}>
                {index > 0 && <span className="text-zinc-600">, </span>}
                {set.weightLb} × {set.reps}
              </span>
            ))}
          </>
        )}
      </p>
      <p>
        <span className="font-semibold text-zinc-300">Heaviest ever</span>{' '}
        {heaviestEver === null ? (
          'First time'
        ) : (
          <>
            <span className="text-zinc-200">
              {heaviestEver.weightLb} lb × {heaviestEver.reps}
            </span>{' '}
            · {shortDate(heaviestEver.completedAt)}
          </>
        )}
      </p>
    </div>
  )
}

/** The entry row's fields as typed. */
type Draft = { weight: string; reps: string; rpe: string; isWarmup: boolean }

/** "per dumbbell" / "added load": how the weight is logged for this equipment. */
function weightHint(equipment: string | null): string | null {
  if (equipment === 'dumbbell') return 'per dumbbell'
  if (equipment === 'body only') return 'added load'
  return null
}

/** One exercise of the open workout: header, target hint, logged sets (tap to edit) and the set entry row. */
export function WorkoutExerciseCard({
  item,
  history = null,
  onLogSet,
  onEditSet,
  onDeleteSet,
  isNotSaved,
  onRetryNow,
  isFirst,
  isLast,
  onMove,
  onRemove,
}: {
  item: WorkoutExercise
  /** Last time and Heaviest ever; null while loading. */
  history?: ExerciseHistoryLines | null
  onLogSet: (input: { weightLb: number; reps: number; rpe: number | null; isWarmup: boolean }) => LogSetResult
  onEditSet: (setId: string, input: SetInput) => EditSetResult
  onDeleteSet: (setId: string) => void
  /** Whether an item's write keeps failing (shows the "not saved" marker). */
  isNotSaved: (target: WriteTarget) => boolean
  onRetryNow: () => void
  isFirst: boolean
  isLast: boolean
  onMove: (offset: -1 | 1) => void
  onRemove: () => void
}) {
  // The logged set open in the inline editor, if any.
  const [editingSetId, setEditingSetId] = useState<string | null>(null)
  // Removing an exercise with logged sets asks first (inline, under the header).
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  // What the user changed in the entry row; null shows the prefill. Reset after each logged set.
  const [draft, setDraft] = useState<Draft | null>(null)
  const [failures, setFailures] = useState<SetInputFailure[]>([])

  const prefill = prefillSet({
    currentSets: item.sets,
    lastTime: history?.lastTime ?? null,
    targetReps: item.targetReps,
  })
  const shown: Draft = draft ?? {
    weight: prefill.weightLb === null ? '' : String(prefill.weightLb),
    reps: prefill.reps === null ? '' : String(prefill.reps),
    rpe: '',
    isWarmup: prefill.isWarmup,
  }
  const workingSets = item.sets.filter((set) => !set.isWarmup).length
  const hint = weightHint(item.equipment)

  function change(fields: Partial<Draft>) {
    setDraft({ ...shown, ...fields })
    // Editing a field clears its error; Draft keys match the validation field names.
    setFailures(failures.filter((failure) => !(failure.field in fields)))
  }

  function step(direction: 'up' | 'down') {
    const current = toNumber(shown.weight)
    change({
      weight: String(stepWeight(Number.isNaN(current) ? 0 : current, direction)),
    })
  }

  function log() {
    const result = onLogSet({
      weightLb: toNumber(shown.weight),
      reps: toNumber(shown.reps),
      rpe: shown.rpe.trim() === '' ? null : toNumber(shown.rpe),
      isWarmup: shown.isWarmup,
    })
    if (result.ok) {
      setDraft(null)
      setFailures([])
    } else {
      setFailures(result.failures)
    }
  }

  const failureFor = (field: SetInputField) => failureText(failures, field)
  const weightError = failureFor('weight')
  const repsError = failureFor('reps')
  const rpeError = failureFor('rpe')

  return (
    <li className="flex flex-col gap-3 rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-800">
      <div className="flex items-center gap-2">
        <p className={`min-w-0 flex-1 truncate font-medium ${item.exerciseArchived ? 'text-zinc-400' : ''}`}>
          {item.exerciseName}
        </p>
        {item.exerciseArchived && (
          <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
        )}
        {isNotSaved({ kind: 'exercise', id: item.id }) && <NotSavedMarker onRetryNow={onRetryNow} />}
        <button
          type="button"
          aria-label={`Move ${item.exerciseName} up`}
          disabled={isFirst}
          onClick={() => onMove(-1)}
          className={iconButton}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={`Move ${item.exerciseName} down`}
          disabled={isLast}
          onClick={() => onMove(1)}
          className={iconButton}
        >
          ↓
        </button>
        <button
          type="button"
          aria-label={`Remove ${item.exerciseName}`}
          onClick={() => (item.sets.length > 0 ? setConfirmingRemove(true) : onRemove())}
          className={`${iconButton} text-red-400`}
        >
          ✕
        </button>
      </div>
      {confirmingRemove && (
        <div role="alertdialog" aria-label={`Remove ${item.exerciseName}`} className="flex flex-col gap-2 rounded-lg bg-zinc-950 p-3">
          <p className="text-sm">
            Remove {item.exerciseName} and its {item.sets.length} logged {item.sets.length === 1 ? 'set' : 'sets'}?
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setConfirmingRemove(false)}
              className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-4 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="min-h-11 flex-1 rounded-lg bg-red-500 px-4 font-semibold text-zinc-950"
            >
              Remove
            </button>
          </div>
        </div>
      )}
      <HistoryLines lines={history} />
      {item.targetSets !== null && item.targetReps !== null && (
        <p className="text-sm text-zinc-400 tabular-nums">
          Target {item.targetSets} × {item.targetReps} · {workingSets} / {item.targetSets} sets
        </p>
      )}

      {item.sets.length > 0 && (
        <ol className="flex flex-col gap-1">
          {item.sets.map((set) =>
            set.id === editingSetId ? (
              <li key={set.id}>
                <SetEditor
                  set={set}
                  onSave={(input) => onEditSet(set.id, input)}
                  onDelete={() => onDeleteSet(set.id)}
                  onClose={() => setEditingSetId(null)}
                />
              </li>
            ) : (
              <li key={set.id} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Edit set ${set.setNumber}`}
                  onClick={() => setEditingSetId(set.id)}
                  className={`flex min-h-9 min-w-0 flex-1 items-center gap-3 rounded text-left text-sm tabular-nums active:bg-zinc-800 ${
                    set.isWarmup ? 'text-zinc-500' : ''
                  }`}
                >
                  <span className="w-5 text-right text-zinc-500">{set.setNumber}</span>
                  <span className="font-semibold">
                    {set.weightLb} lb × {set.reps}
                  </span>
                  {set.rpe !== null && <span>RPE {set.rpe}</span>}
                  {set.isWarmup && <span className="text-xs">Warm-up</span>}
                </button>
                {isNotSaved({ kind: 'set', id: set.id }) && <NotSavedMarker onRetryNow={onRetryNow} />}
              </li>
            ),
          )}
        </ol>
      )}

      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[auto_1fr_auto] items-end gap-1">
          <button
            type="button"
            aria-label={`5 lb less for ${item.exerciseName}`}
            onClick={() => step('down')}
            className={iconButton}
          >
            −
          </button>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-zinc-400">
              Weight (lb)
              {hint && <span className="font-normal"> · {hint}</span>}
            </span>
            <input
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              aria-invalid={weightError !== null}
              value={shown.weight}
              onFocus={(event) => event.target.select()}
              onChange={(event) => change({ weight: event.target.value })}
              className={input}
            />
          </label>
          <button
            type="button"
            aria-label={`5 lb more for ${item.exerciseName}`}
            onClick={() => step('up')}
            className={iconButton}
          >
            +
          </button>
        </div>
        {weightError && <p className="text-xs text-red-400">{weightError}</p>}

        <div className="grid grid-cols-3 items-end gap-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-zinc-400">Reps</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="done"
              aria-invalid={repsError !== null}
              value={shown.reps}
              onFocus={(event) => event.target.select()}
              onChange={(event) => change({ reps: event.target.value })}
              className={input}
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
              value={shown.rpe}
              onFocus={(event) => event.target.select()}
              onChange={(event) => change({ rpe: event.target.value })}
              className={input}
            />
          </label>
          <button
            type="button"
            aria-pressed={shown.isWarmup}
            onClick={() => change({ isWarmup: !shown.isWarmup })}
            className={`min-h-11 rounded-lg px-2 text-sm font-semibold ${
              shown.isWarmup ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            Warm-up
          </button>
        </div>
        {(repsError || rpeError) && (
          <p className="text-xs text-red-400">{[repsError, rpeError].filter(Boolean).join(' · ')}</p>
        )}

        <button
          type="button"
          onClick={log}
          className="min-h-12 rounded-lg bg-emerald-500 px-5 font-semibold text-zinc-950"
        >
          Log set
        </button>
      </div>
    </li>
  )
}
