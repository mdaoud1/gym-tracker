import { useState } from 'react'
import type { Exercise } from '../data/index.ts'
import type { ImportName, ImportNameMatch, ImportResolution } from '../domain/index.ts'
import { blankInput, ExerciseFormScreen } from './ExerciseFormScreen.tsx'
import { ExercisePickerScreen } from './ExercisePickerScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

/** What the user decided for a name; `how` only changes the label. */
export type ImportChoice =
  | { kind: 'exercise'; exerciseId: string; how: 'suggestion' | 'chosen' | 'new' }
  | { kind: 'skip' }

export type ImportChoices = Readonly<Record<string, ImportChoice>>

/** A name's resolution: the user's choice, else an exact match; a suggestion counts only once confirmed. */
export function resolutionFor(name: string, match: ImportNameMatch['match'], choices: ImportChoices): ImportResolution | null {
  const choice = choices[name]
  if (choice?.kind === 'skip') return { kind: 'skip' }
  if (choice) return { kind: 'exercise', exerciseId: choice.exerciseId }
  if (match.kind === 'exact') return { kind: 'exercise', exerciseId: match.exerciseId }
  return null
}

const overlay =
  'fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-zinc-100'
const smallButton = 'min-h-11 rounded-lg px-3 text-sm font-semibold'

/**
 * Match exercises: one row per distinct name in the file. Exact matches are resolved already; anything
 * else needs the suggestion confirmed, another exercise picked (search, or a new custom one prefilled
 * with the name), or a skip.
 */
export function ImportMatchStep({
  names,
  matches,
  choices,
  library,
  onChoose,
}: {
  names: readonly ImportName[]
  matches: readonly ImportNameMatch[]
  choices: ImportChoices
  library: Extract<ExerciseLibrary, { status: 'ready' }>
  onChoose: (name: string, choice: ImportChoice | null) => void
}) {
  // The name whose exercise is being picked, and the custom form's name when it's open.
  const [picking, setPicking] = useState<string | null>(null)
  const [customName, setCustomName] = useState<string | null>(null)
  const setCounts = new Map(names.map((item) => [item.name, item.setCount]))
  const exerciseName = (id: string) => library.exercises.find((exercise) => exercise.id === id)?.name ?? 'Unknown exercise'
  const unresolved = matches.filter(({ name, match }) => resolutionFor(name, match, choices) === null).length

  function pick(exercise: Exercise | undefined, how: 'chosen' | 'new') {
    if (picking === null || !exercise) return
    onChoose(picking, { kind: 'exercise', exerciseId: exercise.id, how })
    setCustomName(null)
    setPicking(null)
  }

  return (
    <>
      <p className="text-sm text-zinc-300">
        {unresolved === 0
          ? `All ${matches.length} ${matches.length === 1 ? 'name is' : 'names are'} matched.`
          : `${unresolved} of ${matches.length} ${matches.length === 1 ? 'name needs' : 'names need'} a decision: use the suggestion, pick another exercise, or skip.`}
      </p>
      <ul className="flex flex-col gap-2">
        {matches.map(({ name, match }) => {
          const choice = choices[name]
          const setCount = setCounts.get(name) ?? 0
          const suggestion = match.kind === 'suggested' ? match.exerciseId : null
          return (
            <li key={name} className="flex flex-col gap-2 rounded-lg bg-zinc-900 p-3">
              <p className="font-semibold break-words">
                {name} <span className="font-normal text-zinc-400">· {setCount} {setCount === 1 ? 'set' : 'sets'}</span>
              </p>
              <p className="text-sm">
                {choice?.kind === 'skip' ? (
                  <span className="text-zinc-400">Skipped: its sets are left out.</span>
                ) : choice ? (
                  <span className="text-emerald-400">
                    → {exerciseName(choice.exerciseId)}
                    {choice.how === 'new' && <span className="text-zinc-400"> (new custom)</span>}
                  </span>
                ) : match.kind === 'exact' ? (
                  <span className="text-emerald-400">
                    → {exerciseName(match.exerciseId)} <span className="text-zinc-400">(matched)</span>
                  </span>
                ) : suggestion ? (
                  <span className="text-amber-300">Suggestion: {exerciseName(suggestion)}</span>
                ) : (
                  <span className="text-amber-300">No match in your library.</span>
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                {!choice && suggestion && (
                  <button
                    type="button"
                    onClick={() => onChoose(name, { kind: 'exercise', exerciseId: suggestion, how: 'suggestion' })}
                    className={`${smallButton} bg-emerald-500 text-zinc-950`}
                  >
                    Use suggestion
                  </button>
                )}
                <button type="button" onClick={() => setPicking(name)} className={`${smallButton} bg-zinc-800 text-zinc-100`}>
                  {choice?.kind === 'exercise' || (!choice && match.kind === 'exact') ? 'Change' : 'Pick exercise'}
                </button>
                {choice?.kind === 'skip' ? (
                  <button type="button" onClick={() => onChoose(name, null)} className={`${smallButton} bg-zinc-800 text-zinc-100`}>
                    Don't skip
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChoose(name, { kind: 'skip' })}
                    className={`${smallButton} bg-zinc-800 text-zinc-400`}
                  >
                    Skip
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {picking !== null && (
        <div inert={customName !== null} className={`${overlay} z-30`}>
          <ExercisePickerScreen
            library={library}
            splitDayName={picking}
            title={`Match “${picking}”`}
            adding={false}
            error={null}
            onPick={(exerciseId) => pick(library.exercises.find((exercise) => exercise.id === exerciseId), 'chosen')}
            onCreateCustom={(query) => setCustomName(query === '' ? picking : query)}
            onCancel={() => setPicking(null)}
          />
        </div>
      )}
      {picking !== null && customName !== null && (
        <div className={`${overlay} z-40`}>
          <ExerciseFormScreen
            title="New exercise"
            backLabel="Cancel"
            initial={blankInput(customName)}
            onSave={library.createCustom}
            onSaved={(exercise) => pick(exercise, 'new')}
            onCancel={() => setCustomName(null)}
          />
        </div>
      )}
    </>
  )
}
