import { describe, expect, it } from 'vitest'
import { bodyWeightSeries } from './index.ts'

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
