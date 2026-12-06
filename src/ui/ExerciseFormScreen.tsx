import { useId, useState, type FormEvent } from 'react'
import type { Exercise, ExerciseWriteError, ExerciseWriteResult } from '../data/index.ts'
import {
  EQUIPMENT,
  MUSCLES,
  validateCustomExerciseInput,
  type CustomExerciseField,
  type CustomExerciseFailure,
  type CustomExerciseInput,
  type Equipment,
  type Muscle,
} from '../domain/index.ts'

/** The form's starting values for an existing exercise (to edit it, or to prefill a copy). */
export function inputFromExercise(exercise: Exercise): CustomExerciseInput {
  return {
    name: exercise.name,
    // Stored values come from the vocabularies; validation rejects any that don't before saving.
    primaryMuscles: exercise.primaryMuscles as Muscle[],
    equipment: exercise.equipment as Equipment | null,
    isCompound: exercise.isCompound,
    instructions: exercise.instructions,
  }
}

/** A blank custom exercise, optionally with a name already typed (e.g. the search text). */
export function blankInput(name = ''): CustomExerciseInput {
  return { name, primaryMuscles: [], equipment: null, isCompound: false, instructions: null }
}

const FAILURE_TEXT: Record<CustomExerciseField, Record<CustomExerciseFailure['reason'], string>> = {
  name: { empty: 'Enter a name.', notInVocabulary: 'Enter a name.' },
  primaryMuscles: { empty: 'Pick at least one muscle.', notInVocabulary: 'Pick muscles from the list.' },
  equipment: { empty: 'Pick equipment from the list.', notInVocabulary: 'Pick equipment from the list.' },
}

const SAVE_ERROR_TEXT: Record<ExerciseWriteError, string> = {
  'invalid-input': "Couldn't save: check the fields above.",
  'not-found': "Couldn't save: this exercise no longer exists or isn't yours to edit.",
  'not-signed-in': "Couldn't save: you're signed out. Sign in again and retry.",
  unknown: "Couldn't save. Check your connection and try again.",
}

/**
 * Create or edit a custom exercise. Validates with the domain rules on Save (and live after
 * the first attempt); a failed save shows an inline error and keeps every value entered.
 */
export function ExerciseFormScreen(props: {
  title: string
  backLabel: string
  initial: CustomExerciseInput
  onSave: (input: CustomExerciseInput) => Promise<ExerciseWriteResult>
  onSaved: (exercise: Exercise) => void
  onCancel: () => void
}) {
  const ids = useId()
  const [name, setName] = useState(props.initial.name)
  const [muscles, setMuscles] = useState<readonly Muscle[]>(props.initial.primaryMuscles)
  const [equipment, setEquipment] = useState(props.initial.equipment)
  const [isCompound, setIsCompound] = useState(props.initial.isCompound)
  const [instructions, setInstructions] = useState(props.initial.instructions ?? '')
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<ExerciseWriteError | null>(null)

  const input: CustomExerciseInput = { name, primaryMuscles: muscles, equipment, isCompound, instructions }
  const validation = validateCustomExerciseInput(input)
  const failureFor = (field: CustomExerciseField) => {
    if (!attempted || validation.ok) return null
    const failure = validation.failures.find((f) => f.field === field)
    return failure ? FAILURE_TEXT[field][failure.reason] : null
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setAttempted(true)
    setSaveError(null)
    if (!validation.ok) return
    setSaving(true)
    const result = await props.onSave(validation.input)
    setSaving(false)
    if (result.ok) props.onSaved(result.exercise)
    else setSaveError(result.error)
  }

  const toggleMuscle = (muscle: Muscle) =>
    setMuscles((current) => (current.includes(muscle) ? current.filter((m) => m !== muscle) : [...current, muscle]))

  const nameError = failureFor('name')
  const musclesError = failureFor('primaryMuscles')
  const equipmentError = failureFor('equipment')

  return (
    <form onSubmit={submit} noValidate className="flex flex-col pb-6">
      <div className="flex items-center justify-between px-2 pt-2">
        <button type="button" onClick={props.onCancel} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ {props.backLabel}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="min-h-11 rounded-lg px-4 font-semibold text-emerald-400 disabled:text-zinc-500"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      <div className="flex flex-col gap-5 p-4">
        <h1 className="text-2xl font-bold">{props.title}</h1>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${ids}-name`} className="text-sm font-semibold text-zinc-300">
            Name
          </label>
          <input
            id={`${ids}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={nameError !== null}
            aria-describedby={nameError ? `${ids}-name-error` : undefined}
            className="w-full rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
          {nameError && <FieldError id={`${ids}-name-error`} text={nameError} />}
        </div>

        <ChipGroup
          label="Primary muscles"
          error={musclesError}
          errorId={`${ids}-muscles-error`}
          options={MUSCLES.map((m) => ({ label: m, selected: muscles.includes(m), onClick: () => toggleMuscle(m) }))}
        />

        <ChipGroup
          label="Equipment"
          error={equipmentError}
          errorId={`${ids}-equipment-error`}
          options={[
            { label: 'none', selected: equipment === null, onClick: () => setEquipment(null) },
            ...EQUIPMENT.map((value) => ({
              label: value,
              selected: equipment === value,
              onClick: () => setEquipment(value),
            })),
          ]}
        />

        <label className="flex min-h-11 items-center justify-between gap-4">
          <span className="flex flex-col">
            <span className="font-semibold">Compound</span>
            <span className="text-sm text-zinc-400">Works several joints, like a squat or bench press.</span>
          </span>
          <input
            type="checkbox"
            checked={isCompound}
            onChange={(e) => setIsCompound(e.target.checked)}
            className="size-6 shrink-0 accent-emerald-500"
          />
        </label>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${ids}-instructions`} className="text-sm font-semibold text-zinc-300">
            Instructions <span className="font-normal text-zinc-500">(optional, one step per line)</span>
          </label>
          <textarea
            id={`${ids}-instructions`}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={5}
            className="w-full rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
        </div>

        {saveError && (
          <p role="alert" className="text-sm text-red-400">
            {SAVE_ERROR_TEXT[saveError]}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 rounded-lg bg-emerald-500 px-5 font-semibold text-zinc-950 disabled:bg-zinc-700 disabled:text-zinc-400"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function FieldError({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} role="alert" className="text-sm text-red-400">
      {text}
    </p>
  )
}

function ChipGroup(props: {
  label: string
  error: string | null
  errorId: string
  options: { label: string; selected: boolean; onClick: () => void }[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-zinc-300">{props.label}</p>
      <div
        role="group"
        aria-label={props.label}
        aria-describedby={props.error ? props.errorId : undefined}
        className="flex flex-wrap gap-2"
      >
        {props.options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.selected}
            onClick={option.onClick}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold capitalize ${
              option.selected ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      {props.error && <FieldError id={props.errorId} text={props.error} />}
    </div>
  )
}
