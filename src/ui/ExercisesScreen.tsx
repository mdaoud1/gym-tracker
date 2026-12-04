import { useMemo } from 'react'
import type { Exercise } from '../data/index.ts'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

// Display order only until the domain's exercise search lands (phase 3 ticket 02) and replaces this.
function alphabetical(exercises: Exercise[]): Exercise[] {
  return exercises
    .filter((exercise) => exercise.archivedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id))
}

export function ExercisesScreen({ library, onOpen }: { library: ExerciseLibrary; onOpen: (exerciseId: string) => void }) {
  return (
    <div className="flex flex-col">
      <h1 className="p-4 pb-2 text-2xl font-bold">Exercises</h1>
      {library.status === 'loading' && <p className="p-4 text-zinc-400">Loading exercises…</p>}
      {library.status === 'error' && (
        <div className="flex flex-col items-start gap-3 p-4">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load the exercise library. Check your connection and try again.
          </p>
          <button type="button" onClick={library.retry} className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold">
            Retry
          </button>
        </div>
      )}
      {library.status === 'ready' && <ExerciseList exercises={library.exercises} onOpen={onOpen} />}
    </div>
  )
}

function ExerciseList({ exercises, onOpen }: { exercises: Exercise[]; onOpen: (exerciseId: string) => void }) {
  const sorted = useMemo(() => alphabetical(exercises), [exercises])
  if (sorted.length === 0) return <p className="p-4 text-zinc-400">No exercises yet.</p>
  return (
    <ul className="divide-y divide-zinc-800/80">
      {sorted.map((exercise) => (
        <li key={exercise.id}>
          <button
            type="button"
            onClick={() => onOpen(exercise.id)}
            className="flex w-full items-center gap-3 px-4 py-2 text-left active:bg-zinc-900"
          >
            {exercise.imageUrl ? (
              <img
                src={exercise.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                width={56}
                height={56}
                className="size-14 shrink-0 rounded-md bg-zinc-800 object-cover"
              />
            ) : (
              <div className="size-14 shrink-0 rounded-md bg-zinc-800" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="truncate font-medium">{exercise.name}</p>
              <p className="truncate text-sm text-zinc-400 capitalize">{exercise.primaryMuscles.join(', ')}</p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}
