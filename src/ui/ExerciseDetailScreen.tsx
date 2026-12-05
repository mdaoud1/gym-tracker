import { useState } from 'react'
import type { Exercise, ExerciseWriteError, ExerciseWriteResult, WorkoutRepository } from '../data/index.ts'
import { ExerciseRecords } from './ExerciseRecords.tsx'

/** One instruction step per non-blank line (the stored format is steps joined with newlines). */
function steps(instructions: string | null): string[] {
  return (instructions ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

const DELETE_ERROR_TEXT: Record<ExerciseWriteError, string> = {
  'invalid-input': "Couldn't delete. Try again.",
  'not-found': "Couldn't delete: this exercise no longer exists or isn't yours.",
  'not-signed-in': "Couldn't delete: you're signed out. Sign in again and retry.",
  unknown: "Couldn't delete. Check your connection and try again.",
}

const DUPLICATE_ERROR_TEXT: Record<ExerciseWriteError, string> = {
  'invalid-input': "Couldn't duplicate. Try again.",
  'not-found': "Couldn't duplicate: this exercise no longer exists.",
  'not-signed-in': "Couldn't duplicate: you're signed out. Sign in again and retry.",
  unknown: "Couldn't duplicate. Check your connection and try again.",
}

/**
 * An exercise's details. Active custom exercises also get Edit and Delete (Delete archives,
 * after confirmation); built-ins are read-only and get Duplicate (an editable custom copy) instead.
 */
export function ExerciseDetailScreen(props: {
  exercise: Exercise
  workoutRepository: WorkoutRepository
  onBack: () => void
  onEdit: () => void
  onArchive: () => Promise<ExerciseWriteResult>
  onArchived: () => void
  onDuplicate: () => Promise<ExerciseWriteResult>
  onDuplicated: (copy: Exercise) => void
}) {
  const { exercise, onBack } = props
  const instructionSteps = steps(exercise.instructions)
  const editable = !exercise.isBuiltIn && exercise.archivedAt === null
  const [duplicating, setDuplicating] = useState(false)
  const [duplicateError, setDuplicateError] = useState<ExerciseWriteError | null>(null)

  async function duplicate() {
    if (duplicating) return
    setDuplicating(true)
    setDuplicateError(null)
    const result = await props.onDuplicate()
    setDuplicating(false)
    if (result.ok) props.onDuplicated(result.exercise)
    else setDuplicateError(result.error)
  }

  return (
    <div className="flex flex-col pb-6">
      <div className="flex items-center justify-between px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Exercises
        </button>
        {editable && (
          <button type="button" onClick={props.onEdit} className="min-h-11 px-4 font-semibold text-emerald-400">
            Edit
          </button>
        )}
        {exercise.isBuiltIn && (
          <button
            type="button"
            onClick={duplicate}
            disabled={duplicating}
            className="min-h-11 px-4 font-semibold text-emerald-400 disabled:text-zinc-500"
          >
            {duplicating ? 'Duplicating…' : 'Duplicate'}
          </button>
        )}
      </div>
      {duplicateError && (
        <p role="alert" className="px-4 pb-2 text-sm text-red-400">
          {DUPLICATE_ERROR_TEXT[duplicateError]}
        </p>
      )}
      {exercise.imageUrl ? (
        <img
          src={exercise.imageUrl}
          alt={exercise.name}
          decoding="async"
          className="aspect-[3/2] w-full bg-zinc-800 object-cover"
        />
      ) : (
        <div className="flex aspect-[3/2] w-full items-center justify-center bg-zinc-800 text-sm text-zinc-500">
          No image
        </div>
      )}
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{exercise.name}</h1>
          {!exercise.isBuiltIn && <MineMarker />}
          {exercise.archivedAt !== null && (
            <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
          )}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-zinc-400">Muscles</dt>
          <dd className="capitalize">{exercise.primaryMuscles.join(', ')}</dd>
          {exercise.equipment !== null && (
            <>
              <dt className="text-zinc-400">Equipment</dt>
              <dd className="capitalize">{exercise.equipment}</dd>
            </>
          )}
          <dt className="text-zinc-400">Type</dt>
          <dd>{exercise.isCompound ? 'Compound' : 'Isolation'}</dd>
        </dl>
        <ExerciseRecords
          repository={props.workoutRepository}
          exerciseId={exercise.id}
          isCompound={exercise.isCompound}
        />
        {instructionSteps.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Instructions</h2>
            <ol className="list-decimal space-y-2 pl-5 text-zinc-200">
              {instructionSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
        )}
        {editable && <DeleteControl name={exercise.name} onArchive={props.onArchive} onArchived={props.onArchived} />}
      </div>
    </div>
  )
}

/** The "mine" marker for a custom exercise. */
export function MineMarker() {
  return (
    <span className="shrink-0 rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">Mine</span>
  )
}

/** Delete with an inline confirmation step, then archive. A failure shows inline and allows a retry. */
function DeleteControl(props: {
  name: string
  onArchive: () => Promise<ExerciseWriteResult>
  onArchived: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<ExerciseWriteError | null>(null)

  async function confirmDelete() {
    if (deleting) return
    setDeleting(true)
    setError(null)
    const result = await props.onArchive()
    setDeleting(false)
    if (result.ok) props.onArchived()
    else setError(result.error)
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-4 min-h-11 self-start rounded-lg bg-zinc-800 px-5 font-semibold text-red-400"
      >
        Delete exercise
      </button>
    )
  }
  return (
    <div role="alertdialog" aria-label="Delete exercise" className="mt-4 flex flex-col gap-3 rounded-lg bg-zinc-900 p-4">
      <p>
        Delete “{props.name}”? It disappears from search. Your logged history on it is kept.
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {DELETE_ERROR_TEXT[error]}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setConfirming(false)
            setError(null)
          }}
          disabled={deleting}
          className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-5 font-semibold"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={confirmDelete}
          disabled={deleting}
          className="min-h-11 flex-1 rounded-lg bg-red-500 px-5 font-semibold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
        >
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </div>
  )
}
