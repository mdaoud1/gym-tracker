import { describe, expect, it } from 'vitest'
import { isOutsideVisibleArea, shouldRevealField } from './keyboardCover.ts'

// iPhone portrait: 812 pt layout viewport; the keyboard leaves the top 480 pt visible.
const keyboardUp = { offsetTop: 0, height: 480 }

describe('isOutsideVisibleArea', () => {
  it('is false for a field fully inside the visible area', () => {
    expect(isOutsideVisibleArea({ top: 100, bottom: 144 }, keyboardUp)).toBe(false)
  })

  it('is true for a field under the keyboard', () => {
    expect(isOutsideVisibleArea({ top: 600, bottom: 644 }, keyboardUp)).toBe(true)
  })

  it('is true for a field the keyboard covers only partly', () => {
    expect(isOutsideVisibleArea({ top: 450, bottom: 494 }, keyboardUp)).toBe(true)
  })

  it('is true for a field above the visible area after iOS pans the viewport', () => {
    expect(isOutsideVisibleArea({ top: 40, bottom: 84 }, { offsetTop: 100, height: 480 })).toBe(true)
  })

  it('keeps a small margin so a field flush with the keyboard edge counts as covered', () => {
    expect(isOutsideVisibleArea({ top: 430, bottom: 476 }, keyboardUp)).toBe(true)
  })
})

describe('shouldRevealField', () => {
  const underKeyboard = { top: 600, bottom: 644 }

  it('reveals a covered field at normal zoom', () => {
    expect(shouldRevealField(underKeyboard, { ...keyboardUp, scale: 1 })).toBe(true)
  })

  it('leaves a visible field alone', () => {
    expect(shouldRevealField({ top: 100, bottom: 144 }, { ...keyboardUp, scale: 1 })).toBe(false)
  })

  it('does nothing while the page is pinch-zoomed, so the view is not yanked', () => {
    expect(shouldRevealField(underKeyboard, { ...keyboardUp, scale: 2 })).toBe(false)
  })
})
