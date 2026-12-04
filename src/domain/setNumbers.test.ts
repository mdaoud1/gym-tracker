import { describe, expect, it } from 'vitest'
import { nextSetNumber } from './index.ts'

describe('Next set number', () => {
  it('is 1 when the exercise has no sets yet', () => {
    expect(nextSetNumber([])).toBe(1)
  })

  it('is one more than the highest set number', () => {
    expect(nextSetNumber([{ setNumber: 1 }, { setNumber: 2 }, { setNumber: 3 }])).toBe(4)
  })

  it('follows the highest set number whatever the order', () => {
    expect(nextSetNumber([{ setNumber: 2 }, { setNumber: 5 }, { setNumber: 1 }])).toBe(6)
  })
})
