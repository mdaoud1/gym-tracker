import { useState, type CSSProperties } from 'react'
import type { EditSetResult, LogSetResult, WorkoutExercise, WriteTarget } from '../data/index.ts'
import {
  prefillSet,
  type LastTime,
  type SetPrs,
  type SetSummary,
  stepWeight,
  type SetInput,
  type SetInputFailure,
  type SetInputField,
  weightHint,
} from '../domain/index.ts'
import { SetEditor } from './SetEditor.tsx'
import { changeDraft, draftToSetInput, draftWeight, failureText, setInputClass as input, type SetDraft } from './setDraft.ts'
import { NotSavedMarker } from './saveStatus.tsx'
import { PrBadge, PrBadgeLabel } from './PrBadge.tsx'
import { shortDate } from './shortDate.ts'
import { iconButton } from './splitShared.tsx'
import type { DragHandleProps } from './useDragReorder.ts'

/** The Last time and Heaviest ever lines of an exercise. */
export type ExerciseHistoryLines = { lastTime: LastTime | null; heaviestEver: SetSummary | null }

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
      {lastTime !== null && lastTime.notes.length > 0 && (
        <p className="text-zinc-400 italic">“{lastTime.notes.join(' · ')}”</p>
      )}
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

/**
 * This workout's note on the exercise, saved when the field loses focus. Opened with the card's note
 * button; a note left empty closes again.
 */
function ExerciseNoteField({
  exerciseName,
  notes,
  autoFocus,
  onSave,
  onClose,
  notSaved,
  onRetryNow,
}: {
  exerciseName: string
  notes: string | null
  autoFocus: boolean
  onSave: (notes: string) => void
  onClose: () => void
  notSaved: boolean
  onRetryNow: () => void
}) {
  const [draft, setDraft] = useState(notes ?? '')
  return (
    <div className="flex items-start gap-2">
      <textarea
        aria-label={`Note for ${exerciseName}`}
        value={draft}
        autoFocus={autoFocus}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          onSave(draft)
          if (draft.trim() === '') onClose()
        }}
        rows={2}
        placeholder="Note for this exercise"
        className="min-w-0 flex-1 rounded-lg bg-zinc-950 p-2 text-base ring-1 ring-zinc-800 outline-none focus:ring-emerald-500"
      />
      {notSaved && <NotSavedMarker onRetryNow={onRetryNow} />}
    </div>
  )
}

/** One exercise of the open workout: header, target hint, logged sets (tap to edit) and the set entry row. */
export function WorkoutExerciseCard({
  item,
  history = null,
  prsBySetId,
  onLogSet,
  onEditSet,
  onDeleteSet,
  isNotSaved,
  onRetryNow,
  dragHandle,
  dragStyle,
  isDragging,
  expanded,
  onToggleExpanded,
  onRemove,
  onSaveNotes,
  savedDraft = null,
  onDraftChange,
}: {
  item: WorkoutExercise
  /** Last time and Heaviest ever; null while loading. */
  history?: ExerciseHistoryLines | null
  /** Each set's PRs (badge and held types); undefined while history loads. */
  prsBySetId?: ReadonlyMap<string, SetPrs>
  onLogSet: (input: SetInput) => LogSetResult
  onEditSet: (setId: string, input: SetInput) => EditSetResult
  onDeleteSet: (setId: string) => void
  /** Whether an item's write keeps failing (shows the "not saved" marker). */
  isNotSaved: (target: WriteTarget) => boolean
  onRetryNow: () => void
  /** Press and hold the card's header, then slide, to move the exercise. */
  dragHandle: DragHandleProps
  dragStyle: CSSProperties | undefined
  isDragging: boolean
  /** Collapsed cards show only the name; tapping the header expands or collapses the card. */
  expanded: boolean
  onToggleExpanded: () => void
  onRemove: () => void
  /** Saves this workout's note on the exercise (blank = none). */
  onSaveNotes: (notes: string) => void
  /** An unsaved entry draft remembered from before the app was reloaded; null shows the prefill. */
  savedDraft?: SetDraft | null
  /** Called with the entry draft whenever it changes (null once the set is logged). */
  onDraftChange?: (draft: SetDraft | null) => void
}) {
  // The logged set open in the inline editor, if any.
  const [editingSetId, setEditingSetId] = useState<string | null>(null)
  // Removing an exercise with logged sets asks first (inline, under the header).
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  // What the user changed in the entry row; null shows the prefill. Reset after each logged set.
  const [draft, setDraftState] = useState<SetDraft | null>(savedDraft)
  function setDraft(next: SetDraft | null) {
    setDraftState(next)
    onDraftChange?.(next)
  }
  const [failures, setFailures] = useState<SetInputFailure[]>([])
  // The note field shows while there's a note, or once the note button was tapped.
  const [noteOpened, setNoteOpened] = useState(false)
  const showNote = noteOpened || item.notes !== null

  const prefill = prefillSet({
    currentSets: item.sets,
    lastTime: history?.lastTime ?? null,
    targetReps: item.targetReps,
  })
  const shown: SetDraft = draft ?? {
    weight: prefill.weightLb === null ? '' : String(prefill.weightLb),
    reps: prefill.reps === null ? '' : String(prefill.reps),
    rpe: '',
    isWarmup: prefill.isWarmup,
  }
  const workingSets = item.sets.filter((set) => !set.isWarmup).length
  const hint = weightHint(item.equipment)

  function change(fields: Partial<SetDraft>) {
    const changed = changeDraft(shown, failures, fields)
    setDraft(changed.draft)
    setFailures(changed.failures)
  }

  function step(direction: 'up' | 'down') {
    change({ weight: String(stepWeight(draftWeight(shown), direction)) })
  }

  function log() {
    const result = onLogSet(draftToSetInput(shown))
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

  const ringClass = isDragging ? 'shadow-xl shadow-black/60 ring-emerald-500' : 'ring-zinc-800'
  // Tapping the header (not one of its buttons) expands a collapsed card or collapses the open one.
  function toggleFromHeader(event: { target: EventTarget }) {
    if ((event.target as HTMLElement).closest('button')) return
    onToggleExpanded()
  }
  const name = (
    <p className={`min-w-0 flex-1 truncate font-medium ${item.exerciseArchived ? 'text-zinc-400' : ''}`}>{item.exerciseName}</p>
  )
  // Markers that matter even when collapsed: archived, and a change that keeps failing to save.
  const notSaved =
    isNotSaved({ kind: 'exercise', id: item.id }) ||
    isNotSaved({ kind: 'exerciseNotes', id: item.id }) ||
    item.sets.some((set) => isNotSaved({ kind: 'set', id: set.id }))

  if (!expanded) {
    return (
      <li style={dragStyle} className={`rounded-lg bg-zinc-900 ring-1 ${ringClass}`}>
        <div
          {...dragHandle}
          role="button"
          tabIndex={0}
          aria-expanded={false}
          onClick={toggleFromHeader}
          onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && onToggleExpanded()}
          className="flex min-h-12 cursor-pointer flex-col justify-center gap-1 px-3 py-2 select-none [-webkit-touch-callout:none]"
        >
          <div className="flex items-center gap-2">
            {name}
            {item.exerciseArchived && (
              <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
            )}
            {notSaved && <NotSavedMarker onRetryNow={onRetryNow} />}
          </div>
          {item.notes !== null && <p className="truncate text-sm text-zinc-400 italic">{item.notes}</p>}
          {/* Collapsed: just the sets logged so far, one line each (warm-ups greyed). */}
          {item.sets.length > 0 && (
            <ol className="flex flex-col text-sm text-zinc-300 tabular-nums">
              {item.sets.map((set) => (
                <li key={set.id} className={`flex gap-3 ${set.isWarmup ? 'text-zinc-500' : ''}`}>
                  <span className="w-5 text-right text-zinc-500">{set.setNumber}</span>
                  <span>
                    {set.weightLb} lb × {set.reps}
                  </span>
                  {set.rpe !== null && <span>RPE {set.rpe}</span>}
                  {set.isWarmup && <span className="text-xs">Warm-up</span>}
                  <PrBadgeLabel prs={prsBySetId?.get(set.id)} />
                </li>
              ))}
            </ol>
          )}
        </div>
      </li>
    )
  }

  return (
    <li style={dragStyle} className={`flex flex-col gap-3 rounded-lg bg-zinc-900 p-3 ring-1 ${ringClass}`}>
      <div
        {...dragHandle}
        aria-expanded
        onClick={toggleFromHeader}
        className="flex cursor-pointer items-center gap-2 select-none [-webkit-touch-callout:none]"
      >
        {name}
        {item.exerciseArchived && (
          <span className="shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">Archived</span>
        )}
        {isNotSaved({ kind: 'exercise', id: item.id }) && <NotSavedMarker onRetryNow={onRetryNow} />}
        {!showNote && (
          <button
            type="button"
            aria-label={`Add a note for ${item.exerciseName}`}
            onClick={() => setNoteOpened(true)}
            className={`${iconButton} text-zinc-300`}
          >
            ✎
          </button>
        )}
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
      {showNote && (
        <ExerciseNoteField
          exerciseName={item.exerciseName}
          notes={item.notes}
          autoFocus={noteOpened && item.notes === null}
          onSave={onSaveNotes}
          onClose={() => setNoteOpened(false)}
          notSaved={isNotSaved({ kind: 'exerciseNotes', id: item.id })}
          onRetryNow={onRetryNow}
        />
      )}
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
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded text-left text-sm tabular-nums active:bg-zinc-800 ${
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
                <PrBadge prs={prsBySetId?.get(set.id)} />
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
