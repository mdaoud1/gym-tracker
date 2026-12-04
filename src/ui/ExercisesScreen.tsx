import { useMemo, useState } from 'react'
import type { Exercise } from '../data/index.ts'
import { MUSCLES, searchExercises, type Muscle } from '../domain/index.ts'
import { MineMarker } from './ExerciseDetailScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

export function ExercisesScreen({
  library,
  onOpen,
  onNew,
}: {
  library: ExerciseLibrary
  onOpen: (exerciseId: string) => void
  /** Opens the new custom exercise form, with a name to start from. */
  onNew: (name: string) => void
}) {
  // Held here (this screen stays mounted while hidden), so the search survives switching tabs.
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 p-4 pb-2">
        <h1 className="text-2xl font-bold">Exercises</h1>
        {library.status === 'ready' && (
          <button
            type="button"
            onClick={() => onNew('')}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 font-semibold text-emerald-400"
          >
            + New exercise
          </button>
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
        <ExerciseList
          exercises={library.exercises}
          onOpen={onOpen}
          query={query}
          muscle={muscle}
          onNew={() => onNew(query.trim())}
          onClear={() => {
            setQuery('')
            setMuscle(null)
          }}
        />
      )}
    </div>
  )
}

/** The search box and muscle chips, shared by the library and the split day exercise picker. */
export function SearchControls(props: {
  query: string
  onQueryChange: (query: string) => void
  muscle: Muscle | null
  onMuscleChange: (muscle: Muscle | null) => void
}) {
  const chip = (label: string, value: Muscle | null) => {
    const selected = props.muscle === value
    return (
      <button
        key={label}
        type="button"
        aria-pressed={selected}
        // Tapping the selected muscle again clears the filter.
        onClick={() => props.onMuscleChange(selected ? null : value)}
        className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold capitalize ${
          selected ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
        }`}
      >
        {label}
      </button>
    )
  }
  return (
    <div className="sticky top-0 z-[1] flex flex-col gap-2 bg-zinc-950 pb-2">
      <div className="px-4">
        <input
          type="search"
          aria-label="Search exercises"
          placeholder="Search exercises"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          value={props.query}
          onChange={(e) => props.onQueryChange(e.target.value)}
          className="w-full rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
        />
      </div>
      <div role="group" aria-label="Filter by muscle" className="flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {chip('All', null)}
        {MUSCLES.map((m) => chip(m, m))}
      </div>
    </div>
  )
}

/** Search results (archived hidden), or an empty state offering to clear the search or add a custom exercise. */
export function ExerciseList(props: {
  exercises: Exercise[]
  query: string
  muscle: Muscle | null
  onClear: () => void
  onNew: () => void
  onOpen: (exerciseId: string) => void
  /** The empty state's add button. */
  newLabel?: string
}) {
  const { exercises, query, muscle, onClear, onNew, onOpen, newLabel = '+ New exercise' } = props
  const results = useMemo(() => searchExercises(exercises, query, muscle), [exercises, query, muscle])
  if (results.length === 0) {
    if (query.trim() === '' && muscle === null) return <p className="p-4 text-zinc-400">No exercises yet.</p>
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <p className="text-zinc-400">
          No exercises match
          {query.trim() !== '' && <> “{query.trim()}”</>}
          {muscle !== null && <> in {muscle}</>}. Try another word or muscle, or add it as your own.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onClear} className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold">
            Clear search
          </button>
          <button
            type="button"
            onClick={onNew}
            className="min-h-11 rounded-lg bg-zinc-800 px-5 font-semibold text-emerald-400"
          >
            {newLabel}
          </button>
        </div>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-zinc-800/80">
      {results.map((exercise) => (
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
              <div className="flex min-w-0 items-center gap-2">
                <p className="truncate font-medium">{exercise.name}</p>
                {!exercise.isBuiltIn && <MineMarker />}
              </div>
              <p className="truncate text-sm text-zinc-400 capitalize">{exercise.primaryMuscles.join(', ')}</p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}
