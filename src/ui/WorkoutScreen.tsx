import { useRef, useState } from 'react'
import { isNotSaved, type FinishResult, type Workout, type WorkoutRepository, type WorkoutWriteError } from '../data/index.ts'
import type { Exercise } from '../data/index.ts'
import { EmptyState } from './EmptyState.tsx'
import { ExerciseFormScreen, blankInput } from './ExerciseFormScreen.tsx'
import { ExercisePickerScreen } from './ExercisePickerScreen.tsx'
import { LoadError } from './LoadError.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'
import { heaviestEver, historyWithViewedWorkout, isInProgress, lastTime, setPrs, type SetPrs } from '../domain/index.ts'
import { NotSavedMarker, RejectionAlert, UnsavedBanner } from './saveStatus.tsx'
import { useExerciseHistory } from './useExerciseHistory.ts'
import { useWorkoutSession } from './useWorkoutSession.ts'
import { WorkoutExerciseCard, type ExerciseHistoryLines } from './WorkoutExerciseCard.tsx'
import { SaveToSplitDay } from './SaveToSplitDay.tsx'
import type { SplitsState } from './useSplits.ts'
import { TimerHeader } from './TimerHeader.tsx'
import { useDragReorder } from './useDragReorder.ts'
import type { SetDraft } from './setDraft.ts'
import { loadWorkoutView, saveWorkoutView, type WorkoutViewMemory } from './workoutViewMemory.ts'

const DISCARD_ERROR_TEXT: Record<WorkoutWriteError, string> = {
  'invalid-input': "Couldn't discard the workout.",
  'not-found': 'This workout no longer exists.',
  conflict: "Couldn't discard the workout.",
  'not-signed-in': 'You are signed out. Sign in again.',
  unknown: "Couldn't discard the workout. Check your connection and try again.",
}

/**
 * The open workout: its exercises with set logging, and Discard. A finished workout (from History) opens
 * in finished mode: read-only timer totals, no Finish or Discard, everything else editable. Render with `key={workout.id}`: the
 * workout session is created from the first `workout` passed.
 */
export function WorkoutScreen({
  workout: loaded,
  repository,
  library,
  splits,
  onDiscarded,
  onFinished,
  onDeleted,
}: {
  workout: Workout
  repository: WorkoutRepository
  library: ExerciseLibrary
  /** For saving this workout's exercises to its split day. */
  splits: SplitsState
  /** Called once the in-progress workout is discarded (or found gone); omitted for a finished workout. */
  onDiscarded?: () => void
  /** Called once the workout is finished and saved. */
  onFinished?: () => void
  /** Called once a finished workout is deleted; omitted for the in-progress workout. */
  onDeleted?: () => void
}) {
  const { session, state } = useWorkoutSession(repository, loaded)
  const { workout } = state
  const [confirmingFinish, setConfirmingFinish] = useState(false)
  // The in-progress workout remembers its open card and entry drafts on this device, so they survive iOS
  // reloading the app after it was backgrounded. Finished workouts (History) don't.
  const remember = isInProgress(workout)
  const memory = useRef<WorkoutViewMemory | null>(null)
  if (memory.current === null) {
    memory.current = (remember ? loadWorkoutView(workout.id) : null) ?? {
      workoutId: workout.id,
      expandedId: null,
      drafts: {},
    }
  }
  function updateMemory(change: Partial<WorkoutViewMemory>) {
    if (!memory.current) return
    memory.current = { ...memory.current, ...change }
    if (remember) saveWorkoutView(memory.current)
  }
  function changeDraft(workoutExerciseId: string, draft: SetDraft | null) {
    const drafts = { ...memory.current?.drafts }
    if (draft) drafts[workoutExerciseId] = draft
    else delete drafts[workoutExerciseId]
    updateMemory({ drafts })
  }
  // One exercise open at a time to keep the screen short: the remembered one, else the first one. A
  // finished workout (History) opens with every card collapsed.
  const [expandedId, setExpandedIdState] = useState<string | null>(() => {
    if (!remember) return null
    const remembered = memory.current?.expandedId
    if (remembered && workout.exercises.some((item) => item.id === remembered)) return remembered
    return workout.exercises[0]?.id ?? null
  })
  function setExpandedId(next: string | null | ((current: string | null) => string | null)) {
    const value = typeof next === 'function' ? next(expandedId) : next
    setExpandedIdState(value)
    updateMemory({ expandedId: value })
  }
  const reorder = useDragReorder<HTMLUListElement>((from, to) => {
    const moved = workout.exercises[from]
    if (moved) session.moveExercise(moved.id, to - from)
  })
  const history = useExerciseHistory(
    repository,
    workout.exercises.map((item) => item.exerciseId),
  )
  /**
   * Last time, Heaviest ever and each set's PRs from the loaded history plus this workout's current sets
   * (pending and not-saved ones included); null until loaded.
   */
  function historyView(
    exerciseId: string,
    isCompound: boolean,
  ): { lines: ExerciseHistoryLines; prsBySetId: Map<string, SetPrs> } | null {
    const loaded = history.status === 'ready' ? history.byExercise[exerciseId] : undefined
    if (loaded === undefined) return null
    const merged = historyWithViewedWorkout(loaded, workout, exerciseId)
    return {
      lines: { lastTime: lastTime(merged, workout), heaviestEver: heaviestEver(merged) },
      prsBySetId: new Map(setPrs(merged, isCompound).map((prs) => [prs.set.id, prs])),
    }
  }
  return (
    <section className="flex flex-col gap-3">
      {state.hasUnsaved && <UnsavedBanner />}
      {state.rejection && <RejectionAlert rejection={state.rejection} onDismiss={session.dismissRejection} />}
      <h1 className="text-2xl font-bold">{workout.splitDayName ?? 'Workout'}</h1>
      <TimerHeader
        timer={workout.timer}
        onToggle={isInProgress(workout) ? () => session.toggleTimer() : null}
        onFinish={isInProgress(workout) && onFinished ? () => setConfirmingFinish(true) : undefined}
      />
      {confirmingFinish && (
        <FinishDialog
          onFinish={() => session.finish()}
          onFinished={() => onFinished?.()}
          onCancel={() => setConfirmingFinish(false)}
        />
      )}
      {isNotSaved(state, { kind: 'timer' }) && (
        <div className="flex justify-end">
          <NotSavedMarker onRetryNow={session.retryNow} />
        </div>
      )}
      {history.status === 'error' && <LoadError what="Last time and Heaviest ever" retry={history.retry} />}
      {workout.exercises.length === 0 ? (
        <EmptyState message="No exercises in this workout yet." />
      ) : (
        <ul ref={reorder.listRef} className="flex flex-col gap-3">
          {workout.exercises.map((item, index) => {
            const view = historyView(item.exerciseId, item.isCompound)
            return (
              <WorkoutExerciseCard
                key={item.id}
                item={item}
                history={view?.lines ?? null}
                prsBySetId={view?.prsBySetId}
                onLogSet={(input) => session.logSet(item.id, input)}
                onEditSet={(setId, input) => session.editSet(setId, input)}
                onDeleteSet={(setId) => session.deleteSet(setId)}
                isNotSaved={(target) => isNotSaved(state, target)}
                onRetryNow={session.retryNow}
                dragHandle={reorder.handleProps(index)}
                dragStyle={reorder.itemStyle(index)}
                isDragging={reorder.draggingIndex === index}
                expanded={item.id === expandedId}
                onToggleExpanded={() => setExpandedId((current) => (current === item.id ? null : item.id))}
                onRemove={() => session.removeExercise(item.id)}
                onSaveNotes={(notes) => session.saveExerciseNotes(item.id, notes)}
                savedDraft={memory.current?.drafts[item.id] ?? null}
                onDraftChange={(draft) => changeDraft(item.id, draft)}
              />
            )
          })}
        </ul>
      )}
      <AddExerciseControl
        library={library}
        targetName={workout.splitDayName ?? 'workout'}
        onAdd={(exercise) => setExpandedId(session.addExercise(exercise))}
      />
      <SaveToSplitDay workout={workout} splits={splits} />
      <NotesField
        notes={workout.notes}
        onSave={session.saveNotes}
        notSaved={isNotSaved(state, { kind: 'notes' })}
        onRetryNow={session.retryNow}
      />
      {!isInProgress(workout) && onDeleted && (
        <DiscardControl
          labels={DELETE_LABELS}
          onDiscard={async () => {
            const result = await session.discard()
            // not-found: already gone (deleted elsewhere); leave either way.
            if (result.ok || result.error === 'not-found') {
              onDeleted()
              return null
            }
            return result.error
          }}
        />
      )}
      {isInProgress(workout) && onDiscarded && (
        <DiscardControl
          labels={DISCARD_LABELS}
          onDiscard={async () => {
            const result = await session.discard()
            // not-found: already gone (discarded elsewhere or finished); reload either way.
            if (result.ok || result.error === 'not-found') {
              onDiscarded()
              return null
            }
            return result.error
          }}
        />
      )}
    </section>
  )
}

const FINISH_FAILURE_TEXT: Record<Exclude<FinishResult, { ok: true }>['reason'], string> = {
  unsaved: "Some changes can't be saved yet, so the workout isn't finished. Check your connection and try again.",
  rejected: "Couldn't finish the workout. It may have been finished or discarded elsewhere.",
}

/**
 * Finish confirmation over the workout. Finishing first waits for unsaved changes; a failure shows here
 * and allows a retry, and the workout stays in progress.
 */
function FinishDialog({
  onFinish,
  onFinished,
  onCancel,
}: {
  onFinish: () => Promise<FinishResult>
  onFinished: () => void
  onCancel: () => void
}) {
  const [finishing, setFinishing] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function confirm() {
    if (finishing) return
    setFinishing(true)
    setFailure(null)
    const result = await onFinish()
    setFinishing(false)
    if (result.ok) onFinished()
    else setFailure(FINISH_FAILURE_TEXT[result.reason])
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div role="alertdialog" aria-label="Finish workout" className="flex w-full flex-col gap-3 rounded-xl bg-zinc-900 p-4">
        <p>Finish this workout? The timer stops and Today moves on to the next split day.</p>
        {failure && (
          <p role="alert" className="text-sm text-red-400">
            {failure}
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={finishing}
            className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-5 font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={finishing}
            className="min-h-11 flex-1 rounded-lg bg-emerald-500 px-5 font-semibold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            {finishing ? 'Saving…' : 'Finish'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** The workout's free-text notes, saved when the field loses focus. */
function NotesField({
  notes,
  onSave,
  notSaved,
  onRetryNow,
}: {
  notes: string | null
  onSave: (notes: string) => void
  notSaved: boolean
  onRetryNow: () => void
}) {
  const [draft, setDraft] = useState(notes ?? '')
  return (
    <label className="mt-2 flex flex-col gap-1">
      <span className="flex items-center justify-between text-sm text-zinc-400">
        Notes
        {notSaved && <NotSavedMarker onRetryNow={onRetryNow} />}
      </span>
      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onSave(draft)}
        rows={3}
        placeholder="How did it feel?"
        className="rounded-lg bg-zinc-900 p-3 text-base"
      />
    </label>
  )
}

type DiscardLabels = { button: string; question: string; confirm: string; busy: string; errors: Record<WorkoutWriteError, string> }

const DISCARD_LABELS: DiscardLabels = {
  button: 'Discard workout',
  question: "Discard this workout? Its exercises and sets are deleted. This can't be undone.",
  confirm: 'Discard',
  busy: 'Discarding…',
  errors: DISCARD_ERROR_TEXT,
}

const DELETE_LABELS: DiscardLabels = {
  button: 'Delete workout',
  question: "Delete this workout from your history? Its exercises and sets are deleted. This can't be undone.",
  confirm: 'Delete',
  busy: 'Deleting…',
  errors: {
    'invalid-input': "Couldn't delete the workout.",
    'not-found': "Couldn't delete the workout.",
    conflict: "Couldn't delete the workout.",
    'not-signed-in': "Couldn't delete the workout. Sign in again and retry.",
    unknown: "Couldn't delete the workout. Check your connection and try again.",
  },
}

/** Discard (or delete) with an inline confirmation step. A failure shows inline and allows a retry. */
function DiscardControl({ labels, onDiscard }: { labels: DiscardLabels; onDiscard: () => Promise<WorkoutWriteError | null> }) {
  const [confirming, setConfirming] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState<WorkoutWriteError | null>(null)

  async function confirmDiscard() {
    if (discarding) return
    setDiscarding(true)
    setError(null)
    const failure = await onDiscard()
    // On success this screen is replaced by Today's Start state.
    setDiscarding(false)
    setError(failure)
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-4 min-h-11 self-start rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-red-400"
      >
        {labels.button}
      </button>
    )
  }
  return (
    <div role="alertdialog" aria-label={labels.button} className="mt-4 flex flex-col gap-3 rounded-lg bg-zinc-900 p-4">
      <p>{labels.question}</p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {labels.errors[error]}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setConfirming(false)
            setError(null)
          }}
          disabled={discarding}
          className="min-h-11 flex-1 rounded-lg bg-zinc-800 px-5 font-semibold"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={confirmDiscard}
          disabled={discarding}
          className="min-h-11 flex-1 rounded-lg bg-red-500 px-5 font-semibold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
        >
          {discarding ? labels.busy : labels.confirm}
        </button>
      </div>
    </div>
  )
}

const overlay =
  'fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-zinc-100'

/**
 * "Add exercise": the shared exercise picker over the workout, and the custom exercise form over that.
 * A pick is added at once (the session saves it in the background), so the picker closes right away.
 */
function AddExerciseControl({
  library,
  targetName,
  onAdd,
}: {
  library: ExerciseLibrary
  targetName: string
  onAdd: (exercise: Exercise) => void
}) {
  const [picking, setPicking] = useState(false)
  // The custom exercise form, opened from the picker with the search text as its name.
  const [customName, setCustomName] = useState<string | null>(null)
  const showForm = picking && customName !== null && library.status === 'ready'

  // Shown in the picker when adding fails, so a tap never silently does nothing.
  const [addError, setAddError] = useState<string | null>(null)

  function add(exercise: Exercise | undefined) {
    if (!exercise) {
      setAddError("Couldn't find that exercise. Try again.")
      return
    }
    try {
      onAdd(exercise)
    } catch (error) {
      setCustomName(null)
      setAddError(`Couldn't add ${exercise.name}. Close and reopen the app, then try again. (${String(error)})`)
      return
    }
    setAddError(null)
    setCustomName(null)
    setPicking(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCustomName(null)
          setAddError(null)
          setPicking(true)
        }}
        className="min-h-11 self-start rounded-lg bg-zinc-800 px-5 font-semibold text-emerald-400"
      >
        + Add exercise
      </button>
      {picking && (
        <div inert={showForm} className={`${overlay} z-30`}>
          <ExercisePickerScreen
            library={library}
            splitDayName={targetName}
            adding={false}
            error={addError}
            onPick={(exerciseId) =>
              add(library.status === 'ready' ? library.exercises.find((exercise) => exercise.id === exerciseId) : undefined)
            }
            onCreateCustom={setCustomName}
            onCancel={() => setPicking(false)}
          />
        </div>
      )}
      {showForm && (
        <div className={`${overlay} z-40`}>
          <ExerciseFormScreen
            title="New exercise"
            backLabel="Cancel"
            initial={blankInput(customName ?? '')}
            onSave={library.createCustom}
            onSaved={add}
            onCancel={() => setCustomName(null)}
          />
        </div>
      )}
    </>
  )
}
