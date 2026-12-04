import { describe, expect, it } from 'vitest'
import { changeDraft, draftFromSet, draftToSetInput, failureText } from './setDraft.ts'

describe('set draft', () => {
  it('turns typed text into a set input: comma decimals, blank RPE is none, blank numbers are invalid (NaN)', () => {
    expect(draftToSetInput({ weight: '102,5', reps: '5', rpe: ' ', isWarmup: true })).toEqual({
      weightLb: 102.5,
      reps: 5,
      rpe: null,
      isWarmup: true,
    })
    expect(draftToSetInput({ weight: '', reps: '', rpe: '8.5', isWarmup: false })).toEqual({
      weightLb: Number.NaN,
      reps: Number.NaN,
      rpe: 8.5,
      isWarmup: false,
    })
  })

  it('starts from a logged set, with no RPE as blank', () => {
    expect(draftFromSet({ weightLb: 135, reps: 5, rpe: null, isWarmup: false })).toEqual({
      weight: '135',
      reps: '5',
      rpe: '',
      isWarmup: false,
    })
  })

  it('a change clears only the errors of the fields it touches', () => {
    const failures = [
      { field: 'weight', reason: 'outOfRange' },
      { field: 'reps', reason: 'outOfRange' },
    ] as const
    const changed = changeDraft({ weight: '', reps: '0', rpe: '', isWarmup: false }, [...failures], { reps: '5' })

    expect(changed).toEqual({
      draft: { weight: '', reps: '5', rpe: '', isWarmup: false },
      failures: [{ field: 'weight', reason: 'outOfRange' }],
    })
  })

  it('states the weight range from the domain limit', () => {
    expect(failureText([{ field: 'weight', reason: 'outOfRange' }], 'weight')).toBe('Enter 0–9999.99 lb')
    expect(failureText([], 'weight')).toBeNull()
  })
})
