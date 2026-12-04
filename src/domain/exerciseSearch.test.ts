import { describe, expect, it } from 'vitest'
import { searchExercises } from './index.ts'
import { exercise } from './testing/builders.ts'

const names = (exercises: readonly { name: string }[]) => exercises.map((e) => e.name)

describe('Exercise search', () => {
  it('returns every active exercise alphabetically for an empty query and no muscle', () => {
    const library = [exercise('Squat'), exercise('Barbell Bench Press'), exercise('Deadlift')]
    expect(names(searchExercises(library, '', null))).toEqual(['Barbell Bench Press', 'Deadlift', 'Squat'])
  })

  it('leaves out archived exercises, with or without a query', () => {
    const library = [exercise('Cable Fly'), exercise('Cable Row', { archivedAt: '2026-05-01T10:00:00.000Z' })]
    expect(names(searchExercises(library, '', null))).toEqual(['Cable Fly'])
    expect(names(searchExercises(library, 'cable', null))).toEqual(['Cable Fly'])
  })

  it.each(['bench press', 'BENCH PRESS', 'press bench', '  press   bench  ', 'bar ench'])(
    'matches when every word of %j appears in the name, ignoring case and order',
    (query) => {
      const library = [exercise('Barbell Bench Press'), exercise('Dumbbell Bench Row'), exercise('Leg Press')]
      expect(names(searchExercises(library, query, null))).toEqual(['Barbell Bench Press'])
    },
  )

  it('returns nothing when any word is missing from every name', () => {
    expect(searchExercises([exercise('Barbell Bench Press')], 'bench squat', null)).toEqual([])
  })

  it('with a muscle, keeps only exercises whose primary muscles include it', () => {
    const library = [
      exercise('Barbell Curl', { primaryMuscles: ['biceps'] }),
      exercise('Close-Grip Bench Press', { primaryMuscles: ['triceps', 'chest'] }),
      exercise('Hammer Curl', { primaryMuscles: ['forearms', 'biceps'] }),
    ]
    expect(names(searchExercises(library, '', 'biceps'))).toEqual(['Barbell Curl', 'Hammer Curl'])
    expect(names(searchExercises(library, '', 'chest'))).toEqual(['Close-Grip Bench Press'])
  })

  it('combines the query with the muscle filter', () => {
    const library = [
      exercise('Barbell Curl', { primaryMuscles: ['biceps'] }),
      exercise('Leg Curl', { primaryMuscles: ['hamstrings'] }),
      exercise('Chin-Up', { primaryMuscles: ['lats', 'biceps'] }),
    ]
    expect(names(searchExercises(library, 'curl', 'biceps'))).toEqual(['Barbell Curl'])
  })

  it('lists names starting with the full query first, then the rest alphabetically', () => {
    const library = [
      exercise('Barbell Bench Press'),
      exercise('Bench Press Machine'),
      exercise('Dumbbell Bench Press'),
      exercise('bench press with chains'),
    ]
    expect(names(searchExercises(library, '  Bench   press ', null))).toEqual([
      'Bench Press Machine',
      'bench press with chains',
      'Barbell Bench Press',
      'Dumbbell Bench Press',
    ])
  })

  it('a name matching every word but not starting with the full query is not a prefix match', () => {
    const library = [exercise('Press Bench Machine'), exercise('Bench Press')]
    expect(names(searchExercises(library, 'press bench', null))).toEqual(['Press Bench Machine', 'Bench Press'])
  })

  it('sorts alphabetically ignoring case', () => {
    const library = [exercise('ab Roller'), exercise('Zercher Squat'), exercise('Arnold Press')]
    expect(names(searchExercises(library, '', null))).toEqual(['ab Roller', 'Arnold Press', 'Zercher Squat'])
  })

  it('breaks name ties by id, so the result never depends on input order', () => {
    const library = [
      exercise('Lat Pulldown', { id: 'b' }),
      exercise('lat pulldown', { id: 'c' }),
      exercise('Lat Pulldown', { id: 'a' }),
      exercise('Cable Row', { id: 'z' }),
    ]
    const expected = ['z', 'a', 'b', 'c']
    expect(searchExercises(library, '', null).map((e) => e.id)).toEqual(expected)
    expect(searchExercises([...library].reverse(), '', null).map((e) => e.id)).toEqual(expected)
  })

  it('returns the caller\'s own exercise objects without changing the input', () => {
    const library = [exercise('Squat'), exercise('Deadlift')]
    const result = searchExercises(library, '', null)
    expect(result[0]).toBe(library[1])
    expect(names(library)).toEqual(['Squat', 'Deadlift'])
  })
})
