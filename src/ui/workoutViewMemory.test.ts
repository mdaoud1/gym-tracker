import { describe, expect, it } from 'vitest'
import { loadWorkoutView, saveWorkoutView } from './workoutViewMemory.ts'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

describe('workout view memory', () => {
  const draft = { weight: '135', reps: '8', rpe: '7.5', isWarmup: false }

  it('returns what was saved for the same workout', () => {
    const storage = memoryStorage()
    saveWorkoutView({ workoutId: 'w1', expandedId: 'we2', drafts: { we2: draft } }, storage)
    expect(loadWorkoutView('w1', storage)).toEqual({ workoutId: 'w1', expandedId: 'we2', drafts: { we2: draft } })
  })

  it('ignores another workout, unreadable JSON and malformed drafts', () => {
    const storage = memoryStorage()
    saveWorkoutView({ workoutId: 'w1', expandedId: 'we2', drafts: {} }, storage)
    expect(loadWorkoutView('w2', storage)).toBeNull()
    storage.setItem('gym-tracker:workout-view', '{oops')
    expect(loadWorkoutView('w1', storage)).toBeNull()
    storage.setItem(
      'gym-tracker:workout-view',
      JSON.stringify({ workoutId: 'w1', expandedId: 3, drafts: { a: draft, b: { weight: 1 } } }),
    )
    expect(loadWorkoutView('w1', storage)).toEqual({ workoutId: 'w1', expandedId: null, drafts: { a: draft } })
  })

  it('survives storage that throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('full')
      },
    }
    expect(() => saveWorkoutView({ workoutId: 'w1', expandedId: null, drafts: {} }, broken)).not.toThrow()
    expect(loadWorkoutView('w1', broken)).toBeNull()
  })
})
