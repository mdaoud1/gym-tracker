import { useState } from 'react'
import type { Muscle } from '../domain/index.ts'
import { ExerciseList, SearchControls } from './ExercisesScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

/**
 * Picks an exercise to add to a split day: the library's search and muscle filter (archived hidden).
 * Tapping an exercise picks it; when nothing matches, the lifter can create a custom exercise instead.
 */
export function ExercisePickerScreen(props: {
  library: ExerciseLibrary
  splitDayName: string
  /** True while a pick is being saved. */
  adding: boolean
  /** Why the last pick couldn't be saved, if it failed. */
  error: string | null
  onPick: (exerciseId: string) => void
  /** Opens the custom exercise form, with the search text as its name. */
  onCreateCustom: (name: string) => void
  onCancel: () => void
}) {
  const { library } = props
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 px-2 pt-2">
        <button type="button" onClick={props.onCancel} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Cancel
        </button>
        {library.status === 'ready' && (
          <button
            type="button"
            onClick={() => props.onCreateCustom(query.trim())}
            className="min-h-11 rounded-lg px-3 font-semibold text-emerald-400"
          >
            + Custom
          </button>
        )}
      </div>
      <div className="px-4 pb-2">
        <h1 className="truncate text-2xl font-bold">Add to {props.splitDayName}</h1>
        {props.adding && <p className="text-sm text-zinc-400">Adding…</p>}
        {props.error && (
          <p role="alert" className="text-sm text-red-400">
            {props.error}
          </p>
        )}
      </div>
      <SearchControls query={query} onQueryChange={setQuery} muscle={muscle} onMuscleChange={setMuscle} />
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
      {library.status === 'ready' && (
        <div inert={props.adding}>
          <ExerciseList
            exercises={library.exercises}
            query={query}
            muscle={muscle}
            onOpen={props.onPick}
            onNew={() => props.onCreateCustom(query.trim())}
            newLabel="+ Create custom exercise"
            onClear={() => {
              setQuery('')
              setMuscle(null)
            }}
          />
        </div>
      )}
    </div>
  )
}
