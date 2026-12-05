import { useMemo, useState, type CSSProperties } from 'react'
import type { Exercise, Split, SplitDay, SplitWriteError } from '../data/index.ts'
import { validateSplitTargets, validName, type SplitTargets } from '../domain/index.ts'
import { EmptyState } from './EmptyState.tsx'
import { SplitDayExerciseRow } from './SplitDayExerciseRow.tsx'
import { useDragReorder, type DragHandleProps } from './useDragReorder.ts'
import {
  button,
  exerciseErrorMessages,
  NameForm,
  RenameForm,
  splitDayErrorMessages,
  TARGET_ERROR,
  type Mode,
} from './splitShared.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitActions, SplitChangeResult } from './useSplits.ts'

/**
 * One split opened: its split days in rotation order, each renamable, deletable and movable, each
 * with its exercises and their target sets × reps.
 */
export function SplitEditor({
  split,
  actions,
  library,
  onAddExercise,
  onBack,
}: {
  split: Split
  actions: SplitActions
  library: ExerciseLibrary
  onAddExercise: (splitDayId: string) => void
  onBack: () => void
}) {
  // The loaded library knows about renames and archiving done since the splits loaded.
  const exercisesById = useMemo(
    () => new Map(library.status === 'ready' ? library.exercises.map((exercise) => [exercise.id, exercise]) : []),
    [library],
  )
  // A failed delete puts the split day back as a new row, so its error is shown here rather than on the row.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(day: SplitDay) {
    setDeleteError(null)
    const result = await actions.removeSplitDay(split.id, day.id)
    if (!result.ok) setDeleteError(`Couldn't delete “${day.name}”. ${splitDayErrorMessages[result.error]}`)
  }

  const dayReorder = useDragReorder<HTMLOListElement>((from, to) => {
    const moved = split.days[from]
    if (!moved) return
    setDeleteError(null)
    void actions.moveSplitDay(split.id, moved.id, to - from).then((result) => {
      if (!result.ok) setDeleteError(`Couldn't move “${moved.name}”. ${splitDayErrorMessages[result.error]}`)
    })
  })

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className={`${button} -ml-2 bg-transparent px-2 text-emerald-400`}>
          ‹ Splits
        </button>
      </div>
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate text-2xl font-bold">{split.name}</h1>
        {split.isActive && (
          <span className="shrink-0 rounded-full bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-400">
            Active
          </span>
        )}
      </div>
      <p className="text-sm text-zinc-400">Split days, in the order you train them. Today suggests the next one.</p>
      <NameForm
        placeholder="New split day name"
        submitLabel="Add day"
        submit={(name) => actions.addSplitDay(split.id, name)}
        messages={splitDayErrorMessages}
      />
      {deleteError && (
        <p role="alert" className="text-sm text-red-400">
          {deleteError}
        </p>
      )}
      {split.days.length === 0 ? (
        <EmptyState message="No split days yet. Add one, like Push, Pull or Legs." />
      ) : (
        <ol ref={dayReorder.listRef} className="flex flex-col gap-3">
          {split.days.map((day, index) => (
            <SplitDayRow
              key={day.id}
              day={day}
              number={index + 1}
              dragHandle={dayReorder.handleProps(index)}
              dragStyle={dayReorder.itemStyle(index)}
              isDragging={dayReorder.draggingIndex === index}
              onRename={(name) => actions.renameSplitDay(split.id, day.id, name)}
              onDelete={() => void handleDelete(day)}
              exercisesById={exercisesById}
              onAddExercise={() => onAddExercise(day.id)}
              onTargets={(itemId, targets) => actions.updateSplitDayExerciseTargets(split.id, day.id, itemId, targets)}
              onMoveExercise={(itemId, offset) => actions.moveSplitDayExercise(split.id, day.id, itemId, offset)}
              onRemoveExercise={(itemId) => actions.removeSplitDayExercise(split.id, day.id, itemId)}
            />
          ))}
        </ol>
      )}
    </div>
  )
}

function SplitDayRow({
  day,
  number,
  dragHandle,
  dragStyle,
  isDragging,
  onRename,
  onDelete,
  exercisesById,
  onAddExercise,
  onTargets,
  onMoveExercise,
  onRemoveExercise,
}: {
  day: SplitDay
  number: number
  /** Press and hold the day's header, then slide, to move the split day. */
  dragHandle: DragHandleProps
  dragStyle: CSSProperties | undefined
  isDragging: boolean
  onRename: (name: string) => Promise<SplitChangeResult>
  onDelete: () => void
  exercisesById: ReadonlyMap<string, Exercise>
  onAddExercise: () => void
  onTargets: (splitDayExerciseId: string, targets: SplitTargets) => Promise<SplitChangeResult>
  onMoveExercise: (splitDayExerciseId: string, offset: number) => Promise<SplitChangeResult>
  onRemoveExercise: (splitDayExerciseId: string) => Promise<SplitChangeResult>
}) {
  const [mode, setMode] = useState<Mode>('view')
  const [error, setError] = useState<SplitWriteError | null>(null)
  // Kept here, not on the exercise row: a failed remove puts the exercise back as a new row.
  const [exerciseError, setExerciseError] = useState<string | null>(null)

  async function runExercise(change: () => Promise<SplitChangeResult>) {
    setExerciseError(null)
    const result = await change()
    if (!result.ok) setExerciseError(exerciseErrorMessages[result.error])
  }

  async function run(change: () => Promise<SplitChangeResult>) {
    setError(null)
    const result = await change()
    if (!result.ok) setError(result.error)
  }

  const exerciseReorder = useDragReorder<HTMLOListElement>((from, to) => {
    const moved = day.exercises[from]
    if (moved) void runExercise(() => onMoveExercise(moved.id, to - from))
  })

  return (
    <li
      style={dragStyle}
      className={`flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ${isDragging ? 'shadow-xl shadow-black/60 ring-emerald-500' : 'ring-zinc-800'}`}
    >
      {mode === 'rename' ? (
        <RenameForm
          initial={day.name}
          label="Split day name"
          onSave={(name) => {
            setMode('view')
            if (validName(name) !== day.name) void run(() => onRename(name))
          }}
          onCancel={() => setMode('view')}
        />
      ) : (
        <div {...dragHandle} className="flex min-h-11 items-center gap-2 select-none [-webkit-touch-callout:none]">
          <span className="w-6 shrink-0 text-sm font-semibold text-zinc-500">{number}</span>
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{day.name}</p>
        </div>
      )}

      {day.exercises.length === 0 ? (
        <EmptyState message="No exercises yet." />
      ) : (
        <ol ref={exerciseReorder.listRef} className="flex flex-col gap-2">
          {day.exercises.map((item, index) => (
            <SplitDayExerciseRow
              key={item.id}
              item={item}
              exercise={exercisesById.get(item.exerciseId)}
              dragHandle={exerciseReorder.handleProps(index)}
              dragStyle={exerciseReorder.itemStyle(index)}
              isDragging={exerciseReorder.draggingIndex === index}
              onTargets={(targets) => {
                if (!validateSplitTargets(targets).ok) return setExerciseError(TARGET_ERROR)
                void runExercise(() => onTargets(item.id, targets))
              }}
              onRemove={() => void runExercise(() => onRemoveExercise(item.id))}
            />
          ))}
        </ol>
      )}
      {exerciseError && (
        <p role="alert" className="text-sm text-red-400">
          {exerciseError}
        </p>
      )}
      <button type="button" onClick={onAddExercise} className={`${button} bg-zinc-800 text-emerald-400`}>
        + Add exercise
      </button>

      {mode === 'confirm-delete' ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-zinc-300">Delete “{day.name}” and its exercises? Past workouts are kept.</p>
          <button
            type="button"
            onClick={() => {
              setMode('view')
              onDelete()
            }}
            className={`${button} bg-red-600 text-white`}
          >
            Delete
          </button>
          <button type="button" onClick={() => setMode('view')} className={`${button} bg-zinc-800`}>
            Cancel
          </button>
        </div>
      ) : (
        mode === 'view' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null)
                setMode('rename')
              }}
              className={`${button} bg-zinc-800`}
            >
              Rename
            </button>
            <button type="button" onClick={() => setMode('confirm-delete')} className={`${button} bg-zinc-800 text-red-400`}>
              Delete
            </button>
          </div>
        )
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {splitDayErrorMessages[error]}
        </p>
      )}
    </li>
  )
}
