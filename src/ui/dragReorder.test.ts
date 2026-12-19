import { describe, expect, it } from 'vitest'
import { dropIndex, makeRoomShift } from './dragReorder.ts'

// Three items with a 10px gap: a short one, a tall one, a short one.
const spans = [
  { top: 0, bottom: 100 },
  { top: 110, bottom: 410 },
  { top: 420, bottom: 520 },
]

describe('Where a dragged item lands', () => {
  it('stays put until its leading edge crosses a neighbour', () => {
    expect(dropIndex(spans, 1, 0)).toBe(1)
    expect(dropIndex(spans, 1, -10)).toBe(1)
    expect(dropIndex(spans, 1, 10)).toBe(1)
  })

  it('moves up as soon as its top edge goes above the item above', () => {
    expect(dropIndex(spans, 1, -11)).toBe(0)
  })

  it('moves down as soon as its bottom edge goes below the item below', () => {
    expect(dropIndex(spans, 1, 11)).toBe(2)
  })

  it('passes several items, one per edge it crosses', () => {
    expect(dropIndex(spans, 0, 319)).toBe(1)
    expect(dropIndex(spans, 0, 321)).toBe(2)
    expect(dropIndex(spans, 2, -1000)).toBe(0)
  })

  it('needs to cross by more than the threshold', () => {
    expect(dropIndex(spans, 1, -20, 12)).toBe(1)
    expect(dropIndex(spans, 1, -23, 12)).toBe(0)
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
