import { describe, expect, it } from 'vitest'
import { MIN_PASSWORD_LENGTH, validateNewPassword } from './index.ts'

describe('New password validation', () => {
  it('requires at least 8 characters', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8)
  })

  it('rejects a password under 8 characters as too short', () => {
    expect(validateNewPassword('seven77', 'seven77')).toBe('too-short')
  })

  it('accepts a matching password of exactly 8 characters', () => {
    expect(validateNewPassword('eight888', 'eight888')).toBeNull()
  })

  it('rejects a confirmation that does not match', () => {
    expect(validateNewPassword('long-enough', 'long-enougH')).toBe('mismatch')
  })

  it('reports too short first when the password is both too short and mismatched', () => {
    expect(validateNewPassword('short', 'other')).toBe('too-short')
  })
})
