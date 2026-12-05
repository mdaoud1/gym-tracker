import { useState } from 'react'
import type { WorkoutRepository } from '../data/index.ts'
import { ExerciseDetailScreen } from './ExerciseDetailScreen.tsx'
import { blankInput, ExerciseFormScreen, inputFromExercise } from './ExerciseFormScreen.tsx'
import { ExercisesScreen } from './ExercisesScreen.tsx'
import type { ExerciseLibrary } from './useExerciseLibrary.ts'

/** The form on top of the stack: a new custom exercise (name prefilled, e.g. from search), or an edit. */
type FormState = { kind: 'new'; name: string } | { kind: 'edit'; exerciseId: string }

const layer = 'absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-zinc-950'

/**
 * The Exercises tab's screen stack: the library list, an exercise's detail on top, and the
 * custom exercise form on top of that. Lower screens stay mounted in their own scroll areas,
 * so Back returns to them with their scroll position and search intact.
 */
export function ExercisesTab({
  library,
  workoutRepository,
}: {
  library: ExerciseLibrary
  workoutRepository: WorkoutRepository
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState | null>(null)
  const ready = library.status === 'ready' ? library : null
  // Looked up from the loaded library each render, so every screen always shows the current data.
  const find = (id: string | null) => (ready && id !== null ? ready.exercises.find((e) => e.id === id) : undefined)
  const open = find(openId)
  const editing = form?.kind === 'edit' ? find(form.exerciseId) : undefined
  const showForm = ready !== null && (form?.kind === 'new' || editing !== undefined)

  return (
    <div className="absolute inset-0">
      <div inert={open !== undefined || showForm} className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain">
        <ExercisesScreen library={library} onOpen={setOpenId} onNew={(name) => setForm({ kind: 'new', name })} />
      </div>
      {ready && open && (
        <div key={open.id} inert={showForm} className={`${layer} z-10`}>
          <ExerciseDetailScreen
            exercise={open}
            workoutRepository={workoutRepository}
            onBack={() => setOpenId(null)}
            onEdit={() => setForm({ kind: 'edit', exerciseId: open.id })}
            onArchive={() => ready.archive(open.id)}
            onArchived={() => setOpenId(null)}
            onDuplicate={() => ready.duplicate(open.id)}
            onDuplicated={(copy) => {
              // The copy's detail goes under its edit form, so Cancel or Save lands on the copy.
              setOpenId(copy.id)
              setForm({ kind: 'edit', exerciseId: copy.id })
            }}
          />
        </div>
      )}
      {ready && showForm && (
        <div key={editing?.id ?? 'new'} className={`${layer} z-20`}>
          {editing ? (
            <ExerciseFormScreen
              title="Edit exercise"
              backLabel="Cancel"
              initial={inputFromExercise(editing)}
              onSave={(input) => ready.updateCustom(editing.id, input)}
              onSaved={() => setForm(null)}
              onCancel={() => setForm(null)}
            />
          ) : (
            <ExerciseFormScreen
              title="New exercise"
              backLabel="Cancel"
              initial={blankInput(form?.kind === 'new' ? form.name : '')}
              onSave={ready.createCustom}
              onSaved={(created) => {
                setForm(null)
                setOpenId(created.id)
              }}
              onCancel={() => setForm(null)}
            />
          )}
        </div>
      )}
    </div>
  )
}
