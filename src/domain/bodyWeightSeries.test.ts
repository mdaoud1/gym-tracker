import { describe, expect, it } from 'vitest'
import { bodyWeightOn, bodyWeightSeries, bodyWeightsNewestFirst, latestBodyWeight, withBodyWeightSaved } from './index.ts'

describe('Body weight series', () => {
  it('comes out oldest date first from unsorted entries', () => {
    const entries = [
      { measuredOn: '2026-03-10', weightLb: 181.4 },
      { measuredOn: '2025-12-31', weightLb: 185 },
      { measuredOn: '2026-01-02', weightLb: 183.2 },
    ]

    expect(bodyWeightSeries(entries)).toEqual([
      { measuredOn: '2025-12-31', weightLb: 185 },
      { measuredOn: '2026-01-02', weightLb: 183.2 },
      { measuredOn: '2026-03-10', weightLb: 181.4 },
    ])
  })

  it('has one point per date, the later entry replacing an earlier one', () => {
    const entries = [
      { measuredOn: '2026-03-10', weightLb: 181.4 },
      { measuredOn: '2026-03-10', weightLb: 180.8 },
    ]

    expect(bodyWeightSeries(entries)).toEqual([{ measuredOn: '2026-03-10', weightLb: 180.8 }])
  })
})

describe('Saving a body weight', () => {
  it('replaces the entry on the same date and keeps the others', () => {
    const entries = [
      { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
      { id: 'b', measuredOn: '2026-03-10', weightLb: 181.4 },
    ]

    expect(withBodyWeightSaved(entries, { id: 'c', measuredOn: '2026-03-10', weightLb: 180.8 })).toEqual([
      { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
      { id: 'c', measuredOn: '2026-03-10', weightLb: 180.8 },
    ])
  })

  it('adds an entry on a new date', () => {
    const entries = [{ id: 'a', measuredOn: '2026-03-09', weightLb: 182 }]

    expect(withBodyWeightSaved(entries, { id: 'b', measuredOn: '2026-03-11', weightLb: 181 })).toEqual([
      { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
      { id: 'b', measuredOn: '2026-03-11', weightLb: 181 },
    ])
  })
})

describe('Latest body weight', () => {
  it('is the entry with the newest date, whatever the order', () => {
    const entries = [
      { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
      { id: 'b', measuredOn: '2026-03-12', weightLb: 180 },
      { id: 'c', measuredOn: '2026-01-02', weightLb: 185 },
    ]

    expect(latestBodyWeight(entries)).toEqual({ id: 'b', measuredOn: '2026-03-12', weightLb: 180 })
  })

  it('is null with no entries', () => {
    expect(latestBodyWeight([])).toBeNull()
  })
})

describe('Body weight on a date', () => {
  const entries = [
    { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
    { id: 'b', measuredOn: '2026-03-12', weightLb: 180 },
  ]

  it('is the entry logged on that date', () => {
    expect(bodyWeightOn(entries, '2026-03-12')).toEqual({ id: 'b', measuredOn: '2026-03-12', weightLb: 180 })
  })

  it('is null when nothing was logged that date', () => {
    expect(bodyWeightOn(entries, '2026-03-10')).toBeNull()
  })
})

describe('Body weights newest first', () => {
  it('lists entries newest date first without changing the input', () => {
    const entries = [
      { id: 'a', measuredOn: '2026-03-09', weightLb: 182 },
      { id: 'b', measuredOn: '2026-03-12', weightLb: 180 },
      { id: 'c', measuredOn: '2025-12-31', weightLb: 185 },
    ]

    expect(bodyWeightsNewestFirst(entries).map((entry) => entry.id)).toEqual(['b', 'a', 'c'])
    expect(entries.map((entry) => entry.id)).toEqual(['a', 'b', 'c'])
  })
})
