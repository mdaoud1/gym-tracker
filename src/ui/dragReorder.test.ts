import { describe, expect, it } from 'vitest'
import { dropIndex, makeRoomShift } from './dragReorder.ts'

// Three 100px items with a 10px gap: middles at 50, 160, 270.
const middles = [50, 160, 270]

describe('Where a dragged item lands', () => {
  it('stays put until its middle passes a neighbour’s middle', () => {
    expect(dropIndex(middles, 0, 50)).toBe(0)
    expect(dropIndex(middles, 0, 159)).toBe(0)
    expect(dropIndex(middles, 1, 161)).toBe(1)
  })

  it('moves down past each middle it crosses', () => {
    expect(dropIndex(middles, 0, 161)).toBe(1)
    expect(dropIndex(middles, 0, 400)).toBe(2)
  })

  it('moves up past each middle it crosses', () => {
    expect(dropIndex(middles, 2, 159)).toBe(1)
    expect(dropIndex(middles, 2, -50)).toBe(0)
  })
})

describe('Making room for a dragged item', () => {
  it('slides the items it passed on the way down up by its size', () => {
    expect([0, 1, 2].map((i) => makeRoomShift(i, 0, 2, 110))).toEqual([0, -110, -110])
  })

  it('slides the items it passed on the way up down by its size', () => {
    expect([0, 1, 2].map((i) => makeRoomShift(i, 2, 0, 110))).toEqual([110, 110, 0])
  })

  it('moves nothing while it is over its own place', () => {
    expect([0, 1, 2].map((i) => makeRoomShift(i, 1, 1, 110))).toEqual([0, 0, 0])
  })
})
