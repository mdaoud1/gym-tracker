import { describe, expect, it } from 'vitest'
import { duplicateName, validName } from './index.ts'

describe('Names (splits and split days)', () => {
  it('is the name trimmed of surrounding whitespace', () => {
    expect(validName('  Push Pull Legs \n')).toBe('Push Pull Legs')
  })

  it.each(['', '   ', '\t\n'])('rejects a blank name %j', (raw) => {
    expect(validName(raw)).toBeNull()
  })
})

describe('Duplicate name', () => {
  it('is the built-in name followed by "(copy)"', () => {
    expect(duplicateName('Barbell Bench Press')).toBe('Barbell Bench Press (copy)')
  })
})
