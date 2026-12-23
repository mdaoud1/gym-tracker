import { useState } from 'react'
import type { SplitWriteError, Workout } from '../data/index.ts'
import { planSplitDayReplacement } from '../domain/index.ts'
import { button, splitDayErrorMessages } from './splitShared.tsx'
import type { SplitsState } from './useSplits.ts'

/**
 * "Save to {split day}": replaces the split day's exercises with this workout's, after a confirmation that
 * names what is added and removed. Shown only while the two differ.
 */
export function SaveToSplitDay({ workout, splits }: { workout: Workout; splits: SplitsState }) {
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<SplitWriteError | null>(null)

  if (splits.status !== 'ready' || workout.splitDayId === null || workout.exercises.length === 0) return null
  const split = splits.splits.find((candidate) => candidate.days.some((day) => day.id === workout.splitDayId))
  const day = split?.days.find((candidate) => candidate.id === workout.splitDayId)
  if (!split || !day) return null

  const plan = planSplitDayReplacement(day.exercises, workout.exercises)
  if (!plan.changed) {
    return saved ? (
      <p role="status" className="text-sm text-emerald-400">
        Saved to {day.name}.
      </p>
    ) : null
  }

  const nameOf = (exerciseId: string) => workout.exercises.find((item) => item.exerciseId === exerciseId)?.exerciseName ?? ''
  const added = plan.addedExerciseIds.map(nameOf)
  const removed = day.exercises.filter((item) => plan.removedIds.includes(item.id)).map((item) => item.exerciseName)

  async function save() {
    if (saving || splits.status !== 'ready' || !split || !day) return
    setSaving(true)
    setError(null)
    const result = await splits.replaceSplitDayExercises(split.id, day.id, workout.exercises)
    setSaving(false)
    if (result.ok) {
      setSaved(true)
      setConfirming(false)
    } else setError(result.error)
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => {
          setError(null)
          setConfirming(true)
        }}
        className={`${button} max-w-full self-start truncate bg-zinc-800 text-emerald-400`}
      >
        Save exercises to {day.name}
      </button>
    )
  }
  return (
    <div role="alertdialog" aria-label={`Save exercises to ${day.name}`} className="flex flex-col gap-3 rounded-lg bg-zinc-900 p-4">
      <p>
        Replace the exercises on {day.name} ({split.name}) with the {workout.exercises.length} in this workout?
      </p>
      {added.length > 0 && <p className="text-sm text-emerald-400">Adds: {added.join(', ')}</p>}
      {removed.length > 0 && <p className="text-sm text-red-400">Removes: {removed.join(', ')}</p>}
      {added.length === 0 && removed.length === 0 && <p className="text-sm text-zinc-400">Only the order changes.</p>}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {splitDayErrorMessages[error]}
        </p>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={() => setConfirming(false)} disabled={saving} className={`${button} flex-1 bg-zinc-800`}>
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className={`${button} flex-1 bg-emerald-500 text-zinc-950`}
        >
          {saving ? 'Saving…' : 'Replace'}
        </button>
      </div>
    </div>
  )
}
