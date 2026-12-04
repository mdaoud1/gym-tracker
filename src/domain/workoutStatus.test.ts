import { describe, expect, it } from 'vitest'
import { isInProgress } from './workoutStatus.ts'

describe('isInProgress', () => {
  it('is true until the workout has an end time', () => {
    expect(isInProgress({ endedAt: null })).toBe(true)
    expect(isInProgress({ endedAt: '2026-05-01T18:00:00.000Z' })).toBe(false)
  })
})
