import { describe, expect, it } from 'vitest'
import { weightHint } from './weightHint.ts'

describe('weightHint', () => {
  it('dumbbells are logged per dumbbell, bodyweight exercises as added load', () => {
    expect(weightHint('dumbbell')).toBe('per dumbbell')
    expect(weightHint('body only')).toBe('added load')
  })

  it('has no hint for other, unknown or no equipment', () => {
    expect(weightHint('barbell')).toBeNull()
    expect(weightHint('kettlebells')).toBeNull()
    expect(weightHint('hovercraft')).toBeNull()
    expect(weightHint(null)).toBeNull()
  })
})
