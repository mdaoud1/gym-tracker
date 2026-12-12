import { describe, expect, it } from 'vitest'
import { toBuiltInExercise, type DatasetExercise } from './mapping.ts'

function record(overrides: Partial<DatasetExercise> = {}): DatasetExercise {
  return {
    id: 'Barbell_Squat',
    name: 'Barbell Squat',
    category: 'strength',
    mechanic: 'compound',
    equipment: 'barbell',
    primaryMuscles: ['quadriceps'],
    instructions: ['Set up under the bar.', 'Squat down and stand up.'],
    images: ['Barbell_Squat/0.jpg', 'Barbell_Squat/1.jpg'],
    ...overrides,
  }
}

describe('toBuiltInExercise', () => {
  it.each(['stretching', 'cardio'])('skips %s exercises', (category) => {
    expect(toBuiltInExercise(record({ category }), new Set())).toBeNull()
  })

  it('maps a lift to a built-in row with instructions joined by newlines', () => {
    const plan = toBuiltInExercise(record({ category: 'powerlifting' }), new Set(['Barbell_Squat']))

    expect(plan?.row).toEqual({
      id: '72df10b9-a61d-58cc-ade2-292b37e02a9c',
      owner_id: null,
      name: 'Barbell Squat',
      primary_muscles: ['quadriceps'],
      equipment: 'barbell',
      instructions: 'Set up under the bar.\nSquat down and stand up.',
      is_compound: true,
      archived_at: null,
    })
  })

  it('marks only the listed lifts compound, whatever the dataset mechanic says', () => {
    const lifts = new Set(['Barbell_Curl'])

    expect(toBuiltInExercise(record(), lifts)?.row.is_compound).toBe(false)
    expect(
      toBuiltInExercise(record({ id: 'Barbell_Curl', mechanic: 'isolation' }), lifts)?.row.is_compound,
    ).toBe(true)
  })

  it('keeps null equipment as null', () => {
    expect(toBuiltInExercise(record({ equipment: null }), new Set())?.row.equipment).toBeNull()
  })

  it('stores no instructions as null', () => {
    expect(toBuiltInExercise(record({ instructions: [] }), new Set())?.row.instructions).toBeNull()
  })

  it('derives the same id from the dataset id on every run, whatever else changes', () => {
    // Expected ids computed independently: Python uuid.uuid5(namespace, dataset id).
    const bench = record({ id: 'Barbell_Bench_Press_-_Medium_Grip', name: 'Barbell Bench Press - Medium Grip' })
    const renamed = { ...bench, name: 'Bench Press', mechanic: 'isolation' }

    expect(toBuiltInExercise(bench, new Set())?.row.id).toBe('112bafab-97d3-5234-9182-77f43733cf10')
    expect(toBuiltInExercise(renamed, new Set())?.row.id).toBe('112bafab-97d3-5234-9182-77f43733cf10')
    expect(toBuiltInExercise(record({ id: '3_4_Sit-Up' }), new Set())?.row.id).toBe('4193c74d-ff10-5e7e-8e37-61e35e357bee')
  })

  it('copies only the first image, to a storage path named by the built-in id', () => {
    expect(toBuiltInExercise(record(), new Set())?.image).toEqual({
      sourcePath: 'Barbell_Squat/0.jpg',
      storagePath: '72df10b9-a61d-58cc-ade2-292b37e02a9c.jpg',
    })
  })

  it('has no image to copy when the dataset has none', () => {
    expect(toBuiltInExercise(record({ images: [] }), new Set())?.image).toBeNull()
  })

  it('renames from the name overrides, keeping the id', () => {
    const plan = toBuiltInExercise(record({ id: 'Butterfly', name: 'Butterfly' }), new Set(), { Butterfly: 'Pec Deck' })
    expect(plan?.row.name).toBe('Pec Deck')
    expect(plan?.row.id).toBe('50779764-fac9-5579-96b6-b9a05ad2169f')
  })
})
