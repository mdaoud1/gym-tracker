import { describe, expect, it } from 'vitest'
import { prList, setPrs, type HistorySet, type PrList, type PrType, type SetSummary } from './index.ts'
import { setsInOrder } from './testing/builders.ts'

const ISOLATION = false
const COMPOUND = true

/** How a set should appear in the PR list. */
function summary(set: HistorySet) {
  return { weightLb: set.weightLb, reps: set.reps, completedAt: set.completedAt }
}

describe('PR list', () => {
  it('an exercise with no history has an empty PR list', () => {
    expect(prList([], COMPOUND)).toEqual({
      heaviest: null,
      oneRepMax: null,
      mostReps: [],
      oneRepMaxHistory: [],
    })
  })
})

describe('PR list: heaviest', () => {
  it('a beaten heaviest is replaced by the set that beat it', () => {
    const history = setsInOrder({ weightLb: 135, reps: 5 }, { weightLb: 140, reps: 3 })

    expect(prList(history, ISOLATION).heaviest).toEqual({
      weightLb: 140,
      reps: 3,
      completedAt: history[1].completedAt,
    })
  })
})

describe('PR list: most reps', () => {
  it('lists the current holder per weight, heaviest weight first; weights done once have none', () => {
    const history = setsInOrder(
      { weightLb: 100, reps: 8 },
      { weightLb: 100, reps: 10 },
      { weightLb: 120, reps: 5 },
      { weightLb: 120, reps: 6 },
      { weightLb: 120, reps: 7 },
      { weightLb: 130, reps: 3 },
    )

    expect(prList(history, ISOLATION).mostReps).toEqual([
      { weightLb: 120, reps: 7, completedAt: history[4].completedAt },
      { weightLb: 100, reps: 10, completedAt: history[1].completedAt },
    ])
  })
})

describe('PR list: 1RM', () => {
  const singles = () =>
    setsInOrder(
      { weightLb: 225, reps: 1 },
      { weightLb: 215, reps: 1 },
      { weightLb: 235, reps: 1 },
      { weightLb: 245, reps: 1 },
    )

  it('compound: the history keeps every beaten max, oldest first; the latest is the current 1RM', () => {
    const history = singles()
    const list = prList(history, COMPOUND)

    expect(list.oneRepMaxHistory).toEqual([summary(history[0]), summary(history[2]), summary(history[3])])
    expect(list.oneRepMax).toEqual({
      weightLb: 245,
      reps: 1,
      completedAt: history[3].completedAt,
    })
  })

  it('isolation: no 1RM history, only the current 1RM holder', () => {
    const history = singles()
    const list = prList(history, ISOLATION)

    expect(list.oneRepMaxHistory).toEqual([])
    expect(list.oneRepMax).toEqual(summary(history[3]))
  })

  it('no singles means no 1RM', () => {
    const history = setsInOrder({ weightLb: 225, reps: 5 })

    expect(prList(history, COMPOUND).oneRepMax).toBeNull()
  })
})

describe('PR list: warm-ups', () => {
  it('warm-ups never appear, however heavy', () => {
    const history = setsInOrder(
      { weightLb: 135, reps: 5 },
      { weightLb: 315, reps: 1, isWarmup: true },
      { weightLb: 135, reps: 12, isWarmup: true },
    )

    expect(prList(history, COMPOUND)).toEqual({
      heaviest: summary(history[0]),
      oneRepMax: null,
      mostReps: [],
      oneRepMaxHistory: [],
    })
  })

  it('only warm-ups gives an empty PR list', () => {
    const history = setsInOrder({ weightLb: 95, reps: 1, isWarmup: true })

    expect(prList(history, COMPOUND)).toEqual({
      heaviest: null,
      oneRepMax: null,
      mostReps: [],
      oneRepMaxHistory: [],
    })
  })
})

describe('PR list agrees with the set badges', () => {
  /** `type:weight×reps@completedAt` for each current record, from either side. */
  function currentFromPrList(list: PrList): string[] {
    const key = (type: PrType, s: SetSummary) => `${type}:${s.weightLb}x${s.reps}@${s.completedAt}`
    return [
      ...(list.oneRepMax ? [key('oneRepMax', list.oneRepMax)] : []),
      ...(list.heaviest ? [key('heaviest', list.heaviest)] : []),
      ...list.mostReps.map((s) => key('mostReps', s)),
    ].sort()
  }

  function currentFromSetPrs(history: HistorySet[], isCompound: boolean): string[] {
    return setPrs(history, isCompound)
      .flatMap(({ set, current }) => current.map((type) => `${type}:${set.weightLb}x${set.reps}@${set.completedAt}`))
      .sort()
  }

  const mixedHistory = () =>
    setsInOrder(
      { weightLb: 95, reps: 8, isWarmup: true },
      { weightLb: 185, reps: 5 },
      { weightLb: 185, reps: 6 },
      { weightLb: 225, reps: 1 },
      { weightLb: 205, reps: 3 },
      { weightLb: 205, reps: 4 },
      { weightLb: 245, reps: 1 },
      { weightLb: 235, reps: 1 },
      { weightLb: 185, reps: 4 },
    )

  it('isolation: every set the list names holds that type, and every holder is listed', () => {
    const history = mixedHistory()

    expect(currentFromPrList(prList(history, ISOLATION))).toEqual(currentFromSetPrs(history, ISOLATION))
  })

  it('compound with a beaten 1RM: only the current 1RM holder is listed as current', () => {
    const history = mixedHistory()
    const list = prList(history, COMPOUND)

    expect(currentFromPrList(list)).toEqual(currentFromSetPrs(history, COMPOUND))
    // The beaten 225 single keeps its badge as history but is not the current 1RM.
    expect(list.oneRepMax).toEqual(summary(history[6]))
    expect(list.oneRepMaxHistory).toEqual([summary(history[3]), summary(history[6])])
  })
})
