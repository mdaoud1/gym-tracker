import { describe, expect, it } from 'vitest'
import { isDemoLink } from './demoAccount.ts'

describe('isDemoLink', () => {
  it('matches /demo with or without a trailing slash, any case', () => {
    expect(isDemoLink('/demo')).toBe(true)
    expect(isDemoLink('/demo/')).toBe(true)
    expect(isDemoLink('/Demo')).toBe(true)
  })

  it('does not match other paths', () => {
    expect(isDemoLink('/')).toBe(false)
    expect(isDemoLink('/demos')).toBe(false)
    expect(isDemoLink('/demo/x')).toBe(false)
  })
})
