import { describe, expect, it } from 'vitest'
import { validateBodyWeightInput } from './index.ts'

const today = '2026-12-04'

describe('Body weight input validation', () => {
  it('accepts an ordinary weigh-in today', () => {
    expect(validateBodyWeightInput({ measuredOn: today, weightLb: 182.4 }, today)).toEqual({ ok: true })
  })

  it.each([0, -1, 10000, Number.NaN])('rejects a weight of %s lb as out of range', (weightLb) => {
    expect(validateBodyWeightInput({ measuredOn: today, weightLb }, today)).toEqual({
      ok: false,
      failures: [{ field: 'weight', reason: 'outOfRange' }],
    })
  })

  it.each([0.01, 9999.99, 0.29])('accepts a weight of %s lb', (weightLb) => {
    expect(validateBodyWeightInput({ measuredOn: today, weightLb }, today)).toEqual({ ok: true })
  })

  it('rejects a weight with three decimals', () => {
    expect(validateBodyWeightInput({ measuredOn: today, weightLb: 182.455 }, today)).toEqual({
      ok: false,
      failures: [{ field: 'weight', reason: 'tooManyDecimals' }],
    })
  })

  it.each(['', '2026-1-05', '12/04/2026', '2026-12-04T00:00', 'yesterday'])('rejects %j as not a date', (measuredOn) => {
    expect(validateBodyWeightInput({ measuredOn, weightLb: 182 }, today)).toEqual({
      ok: false,
      failures: [{ field: 'measuredOn', reason: 'notADate' }],
    })
  })

  it.each(['2026-02-30', '2026-13-01', '2026-04-31', '2025-02-29'])('rejects the impossible date %s', (measuredOn) => {
    expect(validateBodyWeightInput({ measuredOn, weightLb: 182 }, today)).toEqual({
      ok: false,
      failures: [{ field: 'measuredOn', reason: 'notADate' }],
    })
  })

  it('accepts a leap day', () => {
    expect(validateBodyWeightInput({ measuredOn: '2024-02-29', weightLb: 182 }, today)).toEqual({ ok: true })
  })

  it.each(['2026-12-05', '2027-01-01'])('rejects the future date %s', (measuredOn) => {
    expect(validateBodyWeightInput({ measuredOn, weightLb: 182 }, today)).toEqual({
      ok: false,
      failures: [{ field: 'measuredOn', reason: 'inFuture' }],
    })
  })

  it('back-fills an earlier date', () => {
    expect(validateBodyWeightInput({ measuredOn: '2026-11-20', weightLb: 182 }, today)).toEqual({ ok: true })
  })

  it('reports a bad weight and a bad date together', () => {
    expect(validateBodyWeightInput({ measuredOn: '2026-12-05', weightLb: 0 }, today)).toEqual({
      ok: false,
      failures: [
        { field: 'weight', reason: 'outOfRange' },
        { field: 'measuredOn', reason: 'inFuture' },
      ],
    })
  })
})
