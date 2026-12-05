import { describe, expect, it } from 'vitest'
import { fittedDomain } from './chartDomain.ts'

describe('fittedDomain', () => {
  it('rounds outward to the step with a little room around the data', () => {
    expect(fittedDomain([135, 185, 155])).toEqual([130, 190])
  })

  it('gives a single value room on both sides', () => {
    expect(fittedDomain([100])).toEqual([95, 105])
  })

  it('never goes below zero', () => {
    expect(fittedDomain([0, 2])).toEqual([0, 5])
  })

  it('fits decimals to the step', () => {
    expect(fittedDomain([180.4, 182.2], 1)).toEqual([180, 183])
  })

  it('has a default range with no values', () => {
    expect(fittedDomain([])).toEqual([0, 5])
  })
})
