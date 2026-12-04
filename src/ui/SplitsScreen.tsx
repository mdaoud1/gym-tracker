import { useMemo, useState, type FormEvent } from 'react'
import type { Exercise, Split, SplitDay, SplitDayExercise, SplitWriteError } from '../data/index.ts'
import { stepTarget, validateSplitTargets, type SplitTargetField, type SplitTargets } from '../domain/index.ts'
import { ExerciseFormScreen, blankInput } from './ExerciseFormScreen.tsx'
import { ExercisePickerScreen } from './ExercisePickerScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import type { SplitActions, SplitChangeResult, SplitsState } from './useSplits.ts'

const errorMessages: Record<SplitWriteError, string> = {
  'invalid-input': 'Enter a name.',
  'not-found': 'That split no longer exists. Reopen the app to refresh.',
  'not-signed-in': "You're signed out. Sign in again to save changes.",
  unknown: "Couldn't save. Check your connection and try again.",
}

const splitDayErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That split day no longer exists. Reopen the app to refresh.',
  // Blank names are caught before saving, so this is a reorder of a list that is out of date.
  'invalid-input': 'Your split days changed elsewhere. Reopen the app to refresh.',
}

const exerciseErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That exercise is no longer on this split day. Reopen the app to refresh.',
  // Targets are validated before saving, so this is a reorder of a list that is out of date.
  'invalid-input': "This split day's exercises changed elsewhere. Reopen the app to refresh.",
}

const addExerciseErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That split day or exercise no longer exists. Reopen the app to refresh.',
  'invalid-input': "Couldn't add that exercise.",
}

const TARGET_ERROR = 'Targets are whole numbers from 1 to 99.'

const layer = 'absolute inset-0 overflow-y-auto overscroll-contain bg-zinc-950'

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'
const iconButton = 'min-h-11 min-w-11 rounded-lg bg-zinc-800 text-lg font-semibold disabled:opacity-30'
const textInput =
  'min-h-11 min-w-0 flex-1 rounded-lg bg-zinc-900 px-3 text-base ring-1 ring-zinc-800 outline-none focus:ring-emerald-500'

/** Where the exercise picker is adding to. */
type PickerTarget = { splitId: string; splitDayId: string }

/**
 * The Splits tab's screen stack: the split list or one open split, the exercise picker on top, and the
 * custom exercise form on top of that. Lower screens stay mounted, so Back returns with scroll intact.
 */
export function SplitsScreen({ splits, library }: { splits: SplitsState; library: ExerciseLibrary }) {
  // The open split stays open across tab switches (this tab stays mounted).
  const [openSplitId, setOpenSplitId] = useState<string | null>(null)
  const [picker, setPicker] = useState<PickerTarget | null>(null)
  const [adding, setAdding] = useState(false)
  const [pickError, setPickError] = useState<string | null>(null)
  // The custom exercise form, opened from the picker with the search text as its name.
  const [customName, setCustomName] = useState<string | null>(null)

  const openSplit = splits.status === 'ready' ? splits.splits.find((split) => split.id === openSplitId) : undefined
  const pickerDay =
    splits.status === 'ready' && picker
      ? splits.splits.find((split) => split.id === picker.splitId)?.days.find((day) => day.id === picker.splitDayId)
      : undefined
  const showForm = pickerDay !== undefined && customName !== null && library.status === 'ready'

  function openPicker(target: PickerTarget) {
    setPickError(null)
    setCustomName(null)
    setPicker(target)
  }

  async function pick(exerciseId: string) {
    if (splits.status !== 'ready' || !picker || adding) return
    setAdding(true)
    setPickError(null)
    const result = await splits.addSplitDayExercise(picker.splitId, picker.splitDayId, exerciseId)
    setAdding(false)
    if (result.ok) setPicker(null)
    else setPickError(`Couldn't add the exercise. ${addExerciseErrorMessages[result.error]}`)
  }

  return (
    <div className="absolute inset-0">
      <div inert={pickerDay !== undefined} className="absolute inset-0 overflow-y-auto overscroll-contain">
        {splits.status === 'ready' && openSplit ? (
          <SplitEditor
            split={openSplit}
            actions={splits}
            library={library}
            onAddExercise={(splitDayId) => openPicker({ splitId: openSplit.id, splitDayId })}
            onBack={() => setOpenSplitId(null)}
          />
        ) : (
          <SplitList splits={splits} onOpen={setOpenSplitId} />
        )}
      </div>
      {pickerDay && (
        <div key={pickerDay.id} inert={showForm} className={`${layer} z-10`}>
          <ExercisePickerScreen
            library={library}
            splitDayName={pickerDay.name}
            adding={adding}
            error={pickError}
            onPick={(exerciseId) => void pick(exerciseId)}
            onCreateCustom={setCustomName}
            onCancel={() => setPicker(null)}
          />
        </div>
      )}
      {showForm && library.status === 'ready' && (
        <div className={`${layer} z-20`}>
          <ExerciseFormScreen
            title="New exercise"
            backLabel="Cancel"
            initial={blankInput(customName ?? '')}
            onSave={library.createCustom}
            onSaved={(created) => {
              setCustomName(null)
              // Back to the split day with it added; if adding fails, the picker stays open with the error.
              void pick(created.id)
            }}
            onCancel={() => setCustomName(null)}
          />
        </div>
      )}
    </div>
  )
}

function SplitList({ splits, onOpen }: { splits: SplitsState; onOpen: (splitId: string) => void }) {
  // A failed delete puts the split back as a new row, so its error is shown here rather than on the row.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(split: Split) {
    if (splits.status !== 'ready') return
    setDeleteError(null)
    const result = await splits.remove(split.id)
    if (!result.ok) setDeleteError(`Couldn't delete “${split.name}”. ${errorMessages[result.error]}`)
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Splits</h1>
      {splits.status === 'loading' && <p className="text-zinc-400">Loading splits…</p>}
      {splits.status === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load your splits. Check your connection and try again.
          </p>
          <button type="button" onClick={splits.retry} className={`${button} bg-zinc-800`}>
            Retry
          </button>
        </div>
      )}
      {splits.status === 'ready' && (
        <>
          <NameForm placeholder="New split name" submitLabel="New split" submit={splits.create} messages={errorMessages} />
          {deleteError && (
            <p role="alert" className="text-sm text-red-400">
              {deleteError}
            </p>
          )}
          {splits.splits.length === 0 ? (
            <p className="text-zinc-400">No splits yet. Create one, like PPL or an Arnold split.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {splits.splits.map((split) => (
                <SplitRow
                  key={split.id}
                  split={split}
                  actions={splits}
                  onOpen={() => onOpen(split.id)}
                  onDelete={() => void handleDelete(split)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** A one-field "name + submit" form; clears itself after a successful save. */
function NameForm({
  placeholder,
  submitLabel,
  submit,
  messages,
}: {
  placeholder: string
  submitLabel: string
  submit: (name: string) => Promise<SplitChangeResult>
  messages: Record<SplitWriteError, string>
}) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') return setError('invalid-input')
    setSaving(true)
    setError(null)
    const result = await submit(name)
    setSaving(false)
    if (result.ok) setName('')
    else setError(result.error)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint="done"
          className={textInput}
        />
        <button type="submit" disabled={saving} className={`${button} bg-emerald-600 text-white`}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error === 'invalid-input' ? 'Enter a name.' : messages[error]}
        </p>
      )}
    </form>
  )
}

/** An inline rename form: Save submits a trimmed, non-blank name; Cancel leaves it unchanged. */
function RenameForm({
  initial,
  label,
  onSave,
  onCancel,
}: {
  initial: string
  label: string
  onSave: (name: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [blank, setBlank] = useState(false)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (draft.trim() === '') return setBlank(true)
    onSave(draft)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={label}
          autoFocus
          enterKeyHint="done"
          className={`${textInput} bg-zinc-950 ring-zinc-700`}
        />
        <button type="submit" className={`${button} bg-emerald-600 text-white`}>
          Save
        </button>
        <button type="button" onClick={onCancel} className={`${button} bg-zinc-800`}>
          Cancel
        </button>
      </div>
      {blank && (
        <p role="alert" className="text-sm text-red-400">
          Enter a name.
        </p>
      )}
    </form>
  )
}

type Mode = 'view' | 'rename' | 'confirm-delete'

function SplitRow({
  split,
  actions,
  onOpen,
  onDelete,
}: {
  split: Split
  actions: SplitActions
  onOpen: () => void
  onDelete: () => void
}) {
  const [mode, setMode] = useState<Mode>('view')
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function run(change: () => Promise<SplitChangeResult>) {
    setError(null)
    const result = await change()
    if (!result.ok) setError(result.error)
  }

  return (
    <li className={`flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ${split.isActive ? 'ring-emerald-600' : 'ring-zinc-800'}`}>
      {mode === 'rename' ? (
        <RenameForm
          initial={split.name}
          label="Split name"
          onSave={(name) => {
            setMode('view')
            if (name.trim() !== split.name) void run(() => actions.rename(split.id, name))
          }}
          onCancel={() => setMode('view')}
        />
      ) : (
        <button type="button" onClick={onOpen} className="flex min-h-11 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{split.name}</span>
            <span className="block text-sm text-zinc-400">
              {split.days.length === 0
                ? 'No split days yet'
                : split.days.map((day) => day.name).join(' · ')}
            </span>
          </span>
          {split.isActive && (
            <span className="shrink-0 rounded-full bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-400">
              Active
            </span>
          )}
          <span aria-hidden className="shrink-0 text-xl text-zinc-500">
            ›
          </span>
        </button>
      )}

      {mode === 'confirm-delete' ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-zinc-300">Delete “{split.name}” and its split days? Past workouts are kept.</p>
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
              onClick={() => void run(() => actions.setActive(split.isActive ? null : split.id))}
              className={`${button} ${split.isActive ? 'bg-zinc-800' : 'bg-emerald-600 text-white'}`}
            >
              {split.isActive ? 'Make inactive' : 'Set active'}
            </button>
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
          {errorMessages[error]}
        </p>
      )}
    </li>
  )
}

/**
 * One split opened: its split days in rotation order, each renamable, deletable and movable, each
 * with its exercises and their target sets × reps.
 */
function SplitEditor({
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
        <p className="text-zinc-400">No split days yet. Add one, like Push, Pull or Legs.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {split.days.map((day, index) => (
            <SplitDayRow
              key={day.id}
              day={day}
              number={index + 1}
              isFirst={index === 0}
              isLast={index === split.days.length - 1}
              onRename={(name) => actions.renameSplitDay(split.id, day.id, name)}
              onMove={(offset) => actions.moveSplitDay(split.id, day.id, offset)}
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
  isFirst,
  isLast,
  onRename,
  onMove,
  onDelete,
  exercisesById,
  onAddExercise,
  onTargets,
  onMoveExercise,
  onRemoveExercise,
}: {
  day: SplitDay
  number: number
  isFirst: boolean
  isLast: boolean
  onRename: (name: string) => Promise<SplitChangeResult>
  onMove: (offset: -1 | 1) => Promise<SplitChangeResult>
  onDelete: () => void
  exercisesById: ReadonlyMap<string, Exercise>
  onAddExercise: () => void
  onTargets: (splitDayExerciseId: string, targets: SplitTargets) => Promise<SplitChangeResult>
  onMoveExercise: (splitDayExerciseId: string, offset: -1 | 1) => Promise<SplitChangeResult>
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

  return (
    <li className="flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      {mode === 'rename' ? (
        <RenameForm
          initial={day.name}
          label="Split day name"
          onSave={(name) => {
            setMode('view')
            if (name.trim() !== day.name) void run(() => onRename(name))
          }}
          onCancel={() => setMode('view')}
        />
      ) : (
        <div className="flex items-center gap-2">
          <span className="w-6 shrink-0 text-sm font-semibold text-zinc-500">{number}</span>
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{day.name}</p>
          <button
            type="button"
            aria-label={`Move ${day.name} up`}
            disabled={isFirst}
            onClick={() => void run(() => onMove(-1))}
            className={iconButton}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${day.name} down`}
            disabled={isLast}
            onClick={() => void run(() => onMove(1))}
            className={iconButton}
          >
            ↓
          </button>
        </div>
      )}

      {day.exercises.length === 0 ? (
        <p className="text-sm text-zinc-400">No exercises yet.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {day.exercises.map((item, index) => (
            <SplitDayExerciseRow
              key={item.id}
              item={item}
              exercise={exercisesById.get(item.exerciseId)}
              isFirst={index === 0}
              isLast={index === day.exercises.length - 1}
              onTargets={(targets) => {
                if (!validateSplitTargets(targets).ok) return setExerciseError(TARGET_ERROR)
                void runExercise(() => onTargets(item.id, targets))
              }}
              onMove={(offset) => void runExercise(() => onMoveExercise(item.id, offset))}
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

/** One exercise on a split day: name (marked if archived), move up/down, remove, and target sets × reps. */
function SplitDayExerciseRow({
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
