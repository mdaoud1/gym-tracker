import { useState } from 'react'
import type { Exercise, SplitDayExercise } from '../data/index.ts'
import { stepTarget, type SplitTargetField, type SplitTargets } from '../domain/index.ts'
import { iconButton } from './splitShared.tsx'

/** One exercise on a split day: name (marked if archived), move up/down, remove, and target sets × reps. */
export function SplitDayExerciseRow({
  item,
  exercise,
  isFirst,
  isLast,
  onTargets,
  onMove,
  onRemove,
}: {
  item: SplitDayExercise
  /** The exercise as the library has it now, when loaded. */
  exercise: Exercise | undefined
  isFirst: boolean
  isLast: boolean
  onTargets: (targets: SplitTargets) => void
  onMove: (offset: -1 | 1) => void
  onRemove: () => void
}) {
  const name = exercise?.name ?? item.exerciseName
  const archived = exercise ? exercise.archivedAt !== null : item.exerciseArchived
  const targets: SplitTargets = { targetSets: item.targetSets, targetReps: item.targetReps }
  const change = (field: SplitTargetField) => (value: number) => {
    if (value !== targets[field]) onTargets({ ...targets, [field]: value })
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg bg-zinc-950 p-3 ring-1 ring-zinc-800">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <p className={`truncate font-medium ${archived ? 'text-zinc-400' : ''}`}>{name}</p>
          {archived && (
            <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
          )}
        </div>
        <button type="button" aria-label={`Move ${name} up`} disabled={isFirst} onClick={() => onMove(-1)} className={iconButton}>
          ↑
        </button>
        <button type="button" aria-label={`Move ${name} down`} disabled={isLast} onClick={() => onMove(1)} className={iconButton}>
          ↓
        </button>
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className={`${iconButton} text-red-400`}>
          ✕
        </button>
      </div>
      <div className="flex items-end gap-2">
        <TargetStepper label="Sets" exerciseName={name} value={targets.targetSets} onChange={change('targetSets')} />
        <span aria-hidden className="pb-2.5 text-zinc-500">
          ×
        </span>
        <TargetStepper label="Reps" exerciseName={name} value={targets.targetReps} onChange={change('targetReps')} />
      </div>
    </li>
  )
}

/** −/+ buttons around a number the lifter can also type; a typed value is committed on blur or Done. */
function TargetStepper({
  label,
  exerciseName,
  value,
  onChange,
}: {
  label: string
  exerciseName: string
  value: number
  onChange: (value: number) => void
}) {
  // What is being typed; null when not editing, so the saved value shows.
  const [draft, setDraft] = useState<string | null>(null)
  const down = stepTarget(value, 'down')
  const up = stepTarget(value, 'up')

  function commit() {
    if (draft === null) return
    setDraft(null)
    const typed = draft.trim() === '' ? Number.NaN : Number(draft)
    if (typed !== value) onChange(typed)
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-zinc-400">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Fewer ${label.toLowerCase()} for ${exerciseName}`}
          disabled={down === value}
          onClick={() => onChange(down)}
          className={iconButton}
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="done"
          aria-label={`${label} for ${exerciseName}`}
          value={draft ?? String(value)}
          onFocus={(event) => {
            setDraft(String(value))
            event.target.select()
          }}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="min-h-11 w-12 rounded-lg bg-zinc-900 text-center text-base font-semibold ring-1 ring-zinc-800 outline-none focus:ring-emerald-500"
        />
        <button
          type="button"
          aria-label={`More ${label.toLowerCase()} for ${exerciseName}`}
          disabled={up === value}
          onClick={() => onChange(up)}
          className={iconButton}
        >
          +
        </button>
      </div>
    </div>
  )
}
