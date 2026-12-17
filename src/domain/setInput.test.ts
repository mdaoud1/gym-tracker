import { describe, expect, it } from 'vitest'
import { prefillSet, stepWeight, validateSetInput } from './index.ts'
import { historySet, setInput, workout } from './testing/builders.ts'

describe('Set validation', () => {
  it('accepts an ordinary working set', () => {
    expect(validateSetInput(setInput())).toEqual({ ok: true })
  })

  it.each([0, 0.01, 137.5, 9999.99])('accepts a weight of %s lb', (weightLb) => {
    expect(validateSetInput(setInput({ weightLb }))).toEqual({ ok: true })
  })

  it.each([-0.01, 10000])('rejects a weight of %s lb as out of range', (weightLb) => {
    expect(validateSetInput(setInput({ weightLb }))).toEqual({
      ok: false,
      failures: [{ field: 'weight', reason: 'outOfRange' }],
    })
  })

  it('rejects a weight with three decimals', () => {
    expect(validateSetInput(setInput({ weightLb: 137.555 }))).toEqual({
      ok: false,
      failures: [{ field: 'weight', reason: 'tooManyDecimals' }],
    })
  })

  it('accepts two-decimal weights that floating point cannot represent exactly', () => {
    expect(validateSetInput(setInput({ weightLb: 0.29 }))).toEqual({ ok: true })
  })

  it('rejects a weight that is not a number', () => {
    expect(validateSetInput(setInput({ weightLb: Number.NaN }))).toEqual({
      ok: false,
      failures: [{ field: 'weight', reason: 'outOfRange' }],
    })
  })

  it('accepts a single rep', () => {
    expect(validateSetInput(setInput({ reps: 1 }))).toEqual({ ok: true })
  })

  it('rejects zero reps as out of range', () => {
    expect(validateSetInput(setInput({ reps: 0 }))).toEqual({
      ok: false,
      failures: [{ field: 'reps', reason: 'outOfRange' }],
    })
  })

  it('accepts reps up to the largest Postgres integer and rejects one more as out of range', () => {
    expect(validateSetInput(setInput({ reps: 2147483647 }))).toEqual({ ok: true })
    expect(validateSetInput(setInput({ reps: 2147483648 }))).toEqual({
      ok: false,
      failures: [{ field: 'reps', reason: 'outOfRange' }],
    })
  })

  it('rejects a fractional rep count', () => {
    expect(validateSetInput(setInput({ reps: 1.5 }))).toEqual({
      ok: false,
      failures: [{ field: 'reps', reason: 'notWholeNumber' }],
    })
  })

  it.each([null, 1, 7.5, 10])('accepts an RPE of %s', (rpe) => {
    expect(validateSetInput(setInput({ rpe }))).toEqual({ ok: true })
  })

  it.each([0.5, 10.5])('rejects an RPE of %s as out of range', (rpe) => {
    expect(validateSetInput(setInput({ rpe }))).toEqual({
      ok: false,
      failures: [{ field: 'rpe', reason: 'outOfRange' }],
    })
  })

  it('rejects an RPE that is not a half step', () => {
    expect(validateSetInput(setInput({ rpe: 7.3 }))).toEqual({
      ok: false,
      failures: [{ field: 'rpe', reason: 'notHalfStep' }],
    })
  })

  it('reports every failing field together, in weight, reps, RPE order', () => {
    expect(validateSetInput(setInput({ weightLb: 10000, reps: 0, rpe: 7.3 }))).toEqual({
      ok: false,
      failures: [
        { field: 'weight', reason: 'outOfRange' },
        { field: 'reps', reason: 'outOfRange' },
        { field: 'rpe', reason: 'notHalfStep' },
      ],
    })
  })
})

describe('Weight step', () => {
  it('adds and subtracts 5 lb from an odd value as entered, without snapping', () => {
    expect(stepWeight(137.5, 'up')).toBe(142.5)
    expect(stepWeight(137.5, 'down')).toBe(132.5)
  })

  it('never goes below 0 lb', () => {
    expect(stepWeight(2, 'down')).toBe(0)
    expect(stepWeight(0, 'down')).toBe(0)
  })

  it('never goes above 9999.99 lb', () => {
    expect(stepWeight(9997, 'up')).toBe(9999.99)
    expect(stepWeight(9999.99, 'up')).toBe(9999.99)
    expect(stepWeight(9999.99, 'down')).toBe(9994.99)
  })

  it('stays exact to 2 decimals despite floating point', () => {
    expect(0.56 + 5).not.toBe(5.56) // the raw sum would leak float noise into the input
    expect(stepWeight(0.1, 'up')).toBe(5.1)
    expect(stepWeight(0.56, 'up')).toBe(5.56)
    expect(stepWeight(5.56, 'down')).toBe(0.56)
  })
})

describe('Prefill for a new set', () => {
  it('copies weight, reps and warm-up flag from the previous set of this exercise in this workout', () => {
    const today = workout({ id: 'today', startedAt: '2026-06-01T10:00:00.000Z', endedAt: null })
    const currentSets = [
      today.set({ setNumber: 2, weightLb: 135, reps: 8, rpe: 8, isWarmup: false }),
      today.set({ setNumber: 1, weightLb: 95, reps: 10, isWarmup: true }),
    ]
    const before = workout({ id: 'before', startedAt: '2026-05-01T10:00:00.000Z' })
    const lastTime = { workoutStartedAt: before.ref.startedAt, sets: [before.set({ weightLb: 200 })], notes: [] }

    expect(prefillSet({ currentSets, lastTime, targetReps: 12 })).toEqual({
      weightLb: 135,
      reps: 8,
      isWarmup: false,
    })
  })

  it("falls back to Last time's first set when nothing is logged yet today", () => {
    const before = workout({ id: 'before', startedAt: '2026-05-01T10:00:00.000Z' })
    const lastTime = {
      workoutStartedAt: before.ref.startedAt,
      sets: [
        before.set({ setNumber: 1, weightLb: 45, reps: 12, rpe: 5, isWarmup: true }),
        before.set({ setNumber: 2, weightLb: 135, reps: 5 }),
      ],
      notes: [],
    }

    expect(prefillSet({ currentSets: [], lastTime, targetReps: 8 })).toEqual({
      weightLb: 45,
      reps: 12,
      isWarmup: true,
    })
  })

  it("with no set today and no Last time, leaves weight empty and uses the split day's target reps", () => {
    expect(prefillSet({ currentSets: [], lastTime: null, targetReps: 8 })).toEqual({
      weightLb: null,
      reps: 8,
      isWarmup: false,
    })
  })

  it('with no set today, no Last time and no target, leaves weight and reps empty', () => {
    expect(prefillSet({ currentSets: [], lastTime: null, targetReps: null })).toEqual({
      weightLb: null,
      reps: null,
      isWarmup: false,
    })
  })

  it('never prefills RPE', () => {
    const currentSets = [{ ...setInput({ rpe: 9 }), setNumber: 1 }]
    const lastTime = { workoutStartedAt: '2026-05-01T10:00:00.000Z', sets: [historySet({ rpe: 9 })], notes: [] }

    expect(prefillSet({ currentSets, lastTime: null, targetReps: null })).not.toHaveProperty('rpe')
    expect(prefillSet({ currentSets: [], lastTime, targetReps: null })).not.toHaveProperty('rpe')
  })
})
