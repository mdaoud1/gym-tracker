import { describe, expect, it } from 'vitest'
import { validateCustomExerciseInput } from './index.ts'
import { customExerciseInput } from './testing/builders.ts'

// Values that skipped the type checker (e.g. read from the database): validation still rejects them.
const unchecked = <T,>(value: unknown) => value as T

describe('Custom exercise validation', () => {
  it('accepts a complete custom exercise as entered', () => {
    expect(validateCustomExerciseInput(customExerciseInput())).toEqual({
      ok: true,
      input: {
        name: 'Hack Squat',
        primaryMuscles: ['quadriceps'],
        equipment: 'machine',
        isCompound: true,
        instructions: null,
      },
    })
  })

  it.each(['', '   ', '\n\t'])('rejects a blank name (%j) as empty', (name) => {
    expect(validateCustomExerciseInput(customExerciseInput({ name }))).toEqual({
      ok: false,
      failures: [{ field: 'name', reason: 'empty' }],
    })
  })

  it('trims the name for saving', () => {
    const result = validateCustomExerciseInput(customExerciseInput({ name: '  Hack Squat  ' }))

    expect(result.ok && result.input.name).toBe('Hack Squat')
  })

  it('rejects an exercise with no primary muscle as empty', () => {
    expect(validateCustomExerciseInput(customExerciseInput({ primaryMuscles: [] }))).toEqual({
      ok: false,
      failures: [{ field: 'primaryMuscles', reason: 'empty' }],
    })
  })

  it('accepts several primary muscles, keeping the order picked', () => {
    const result = validateCustomExerciseInput(customExerciseInput({ primaryMuscles: ['quadriceps', 'glutes'] }))

    expect(result.ok && result.input.primaryMuscles).toEqual(['quadriceps', 'glutes'])
  })

  it.each([['Chest'], ['pecs'], ['chest', 'core']])('rejects muscles outside the vocabulary (%j)', (...primaryMuscles) => {
    expect(validateCustomExerciseInput(customExerciseInput({ primaryMuscles: unchecked(primaryMuscles) }))).toEqual({
      ok: false,
      failures: [{ field: 'primaryMuscles', reason: 'notInVocabulary' }],
    })
  })

  it('drops a muscle picked twice', () => {
    const result = validateCustomExerciseInput(customExerciseInput({ primaryMuscles: ['glutes', 'quadriceps', 'glutes'] }))

    expect(result.ok && result.input.primaryMuscles).toEqual(['glutes', 'quadriceps'])
  })

  it.each([null, 'body only', 'e-z curl bar'] as const)('accepts equipment %j', (equipment) => {
    const result = validateCustomExerciseInput(customExerciseInput({ equipment }))

    expect(result.ok && result.input.equipment).toBe(equipment)
  })

  it.each(['Barbell', 'smith machine', ''])('rejects equipment %j outside the vocabulary', (equipment) => {
    expect(validateCustomExerciseInput(customExerciseInput({ equipment: unchecked(equipment) }))).toEqual({
      ok: false,
      failures: [{ field: 'equipment', reason: 'notInVocabulary' }],
    })
  })

  it('trims instructions for saving and keeps the line breaks between steps', () => {
    const result = validateCustomExerciseInput(
      customExerciseInput({ instructions: '\n  Sit in the machine.\nPush the platform up.  \n' }),
    )

    expect(result.ok && result.input.instructions).toBe('Sit in the machine.\nPush the platform up.')
  })

  it.each(['', '  \n '])('saves blank instructions (%j) as none', (instructions) => {
    const result = validateCustomExerciseInput(customExerciseInput({ instructions }))

    expect(result.ok && result.input.instructions).toBeNull()
  })

  it('keeps the compound flag as entered', () => {
    const result = validateCustomExerciseInput(customExerciseInput({ isCompound: false }))

    expect(result.ok && result.input.isCompound).toBe(false)
  })

  it('reports every failing field together, in name, muscles, equipment order', () => {
    expect(
      validateCustomExerciseInput(customExerciseInput({ name: ' ', primaryMuscles: [], equipment: unchecked('rope') })),
    ).toEqual({
      ok: false,
      failures: [
        { field: 'name', reason: 'empty' },
        { field: 'primaryMuscles', reason: 'empty' },
        { field: 'equipment', reason: 'notInVocabulary' },
      ],
    })
  })
})
