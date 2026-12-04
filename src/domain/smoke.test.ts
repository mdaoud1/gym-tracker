import { describe, expect, it } from 'vitest'

// Proves the Vitest runner is wired up. Real domain tests arrive in phase 2.
describe('test runner', () => {
  it('runs TypeScript tests from the domain layer', () => {
    expect([1, 2, 3].map((n) => n * 2)).toEqual([2, 4, 6])
  })
})
