// Custom exercise rules: what a custom exercise needs before it is saved, and how it is saved.
import { EQUIPMENT, MUSCLES } from './exerciseVocabulary.ts'
import { validName } from './names.ts'
import type { CustomExerciseFailure, CustomExerciseInput, CustomExerciseValidation } from './types.ts'

const MUSCLE_SET: ReadonlySet<string> = new Set(MUSCLES)
const EQUIPMENT_SET: ReadonlySet<string> = new Set(EQUIPMENT)

/**
 * A custom exercise needs a name (after trimming) and at least one primary muscle, with
 * muscles and equipment from the vocabularies, so it can always be found by name and by muscle.
 */
export function validateCustomExerciseInput(input: CustomExerciseInput): CustomExerciseValidation {
  const failures: CustomExerciseFailure[] = []
  const name = validName(input.name)
  const primaryMuscles = [...new Set(input.primaryMuscles)]
  const instructions = input.instructions?.trim() || null

  if (name === null) failures.push({ field: 'name', reason: 'empty' })

  if (primaryMuscles.length === 0) {
    failures.push({ field: 'primaryMuscles', reason: 'empty' })
  } else if (!primaryMuscles.every((muscle) => MUSCLE_SET.has(muscle))) {
    failures.push({ field: 'primaryMuscles', reason: 'notInVocabulary' })
  }

  if (input.equipment !== null && !EQUIPMENT_SET.has(input.equipment)) {
    failures.push({ field: 'equipment', reason: 'notInVocabulary' })
  }

  if (failures.length > 0 || name === null) return { ok: false, failures }
  return { ok: true, input: { ...input, name, primaryMuscles, instructions } }
}
