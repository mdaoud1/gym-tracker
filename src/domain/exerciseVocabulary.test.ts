import { describe, expect, it } from 'vitest'
import { EQUIPMENT, MUSCLES } from './index.ts'

// Expected values are free-exercise-db's own `primaryMuscles` and `equipment` values.
describe('Exercise vocabularies', () => {
  it('lists the 17 dataset muscles', () => {
    expect(MUSCLES).toEqual([
      'abdominals',
      'abductors',
      'adductors',
      'biceps',
      'calves',
      'chest',
      'forearms',
      'glutes',
      'hamstrings',
      'lats',
      'lower back',
      'middle back',
      'neck',
      'quadriceps',
      'shoulders',
      'traps',
      'triceps',
    ])
  })

  it('lists the equipment values of the seeded (non-stretching, non-cardio) dataset', () => {
    expect(EQUIPMENT).toEqual([
      'bands',
      'barbell',
      'body only',
      'cable',
      'dumbbell',
      'e-z curl bar',
      'exercise ball',
      'kettlebells',
      'machine',
      'medicine ball',
      'other',
    ])
  })
})
