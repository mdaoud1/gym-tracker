import { describe, expect, it } from 'vitest'
import { setPrs, type HistorySet, type PrType, type SetPrs } from './index.ts'
import { historySet, setsInOrder, workout } from './testing/builders.ts'

const ISOLATION = false
const COMPOUND = true

/** The PRs of the set with the given id. */
function prsOf(result: SetPrs[], set: HistorySet): SetPrs {
  const found = result.find((setWithPrs) => setWithPrs.set.id === set.id)
  if (!found) throw new Error(`no PRs for ${set.id}`)
  return found
}

function heldOf(result: SetPrs[], set: HistorySet): PrType[] {
  return prsOf(result, set).held
}

describe('Heaviest PR', () => {
  it('the first working set ever on the exercise is a heaviest PR', () => {
    const [first] = setsInOrder({ weightLb: 135, reps: 5 })

    expect(heldOf(setPrs([first], ISOLATION), first)).toEqual(['heaviest'])
  })

  it('a set lighter than an earlier working set is not a heaviest PR', () => {
    const history = setsInOrder({ weightLb: 135, reps: 5 }, { weightLb: 125, reps: 5 })

    expect(prsOf(setPrs(history, ISOLATION), history[1]).achieved).not.toContain('heaviest')
  })

  it('a heavier set beats the heaviest PR and the beaten set loses its heaviest badge', () => {
    const [old, heavier] = setsInOrder({ weightLb: 135, reps: 5 }, { weightLb: 140, reps: 3 })
    const result = setPrs([old, heavier], ISOLATION)

    expect(prsOf(result, old).achieved).toEqual(['heaviest'])
    expect(heldOf(result, old)).toEqual([])
    expect(prsOf(result, old).badge).toBeNull()
    expect(heldOf(result, heavier)).toContain('heaviest')
  })

  it('a tie with the heaviest weight is not a heaviest PR; the earlier set keeps the PR', () => {
    const [first, tie] = setsInOrder({ weightLb: 135, reps: 5 }, { weightLb: 135, reps: 5 })
    const result = setPrs([first, tie], ISOLATION)

    expect(prsOf(result, tie).achieved).not.toContain('heaviest')
    expect(heldOf(result, first)).toEqual(['heaviest'])
  })
})

describe('Most-reps PR', () => {
  it('more reps than every earlier working set at the same weight is a most-reps PR', () => {
    const history = setsInOrder({ weightLb: 100, reps: 5 }, { weightLb: 100, reps: 6 })

    expect(heldOf(setPrs(history, ISOLATION), history[1])).toEqual(['mostReps'])
  })

  it('the first set at a new weight is never a most-reps PR', () => {
    const history = setsInOrder({ weightLb: 100, reps: 5 }, { weightLb: 90, reps: 12 })

    expect(prsOf(setPrs(history, ISOLATION), history[1]).achieved).toEqual([])
  })

  it('compares reps only with earlier sets at exactly the same weight', () => {
    const history = setsInOrder(
      { weightLb: 90, reps: 15 },
      { weightLb: 100, reps: 5 },
      { weightLb: 90, reps: 10 },
      { weightLb: 90, reps: 16 },
    )
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[2]).achieved).toEqual([])
    expect(heldOf(result, history[3])).toEqual(['mostReps'])
  })

  it('a tie in reps at the same weight is not a most-reps PR; the earlier set keeps the PR', () => {
    const history = setsInOrder(
      { weightLb: 100, reps: 5 },
      { weightLb: 100, reps: 6 },
      { weightLb: 100, reps: 6 },
    )
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[2]).achieved).toEqual([])
    expect(heldOf(result, history[1])).toEqual(['mostReps'])
  })

  it('a most-reps PR is lost when a later set beats it at the same weight, not at another weight', () => {
    const history = setsInOrder(
      { weightLb: 100, reps: 5 },
      { weightLb: 100, reps: 6 },
      { weightLb: 110, reps: 3 },
      { weightLb: 110, reps: 4 },
      { weightLb: 100, reps: 7 },
    )
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[1]).achieved).toEqual(['mostReps'])
    expect(heldOf(result, history[1])).toEqual([])
    expect(heldOf(result, history[3])).toEqual(['mostReps'])
    expect(heldOf(result, history[4])).toEqual(['mostReps'])
  })
})

describe('1RM PR', () => {
  it('the first single ever on the exercise is a 1RM PR', () => {
    const history = setsInOrder({ weightLb: 300, reps: 5 }, { weightLb: 250, reps: 1 })

    expect(heldOf(setPrs(history, ISOLATION), history[1])).toEqual(['oneRepMax'])
  })

  it('a single heavier than every earlier single is a 1RM PR', () => {
    const history = setsInOrder({ weightLb: 250, reps: 1 }, { weightLb: 260, reps: 1 })

    expect(prsOf(setPrs(history, ISOLATION), history[1]).achieved).toContain('oneRepMax')
  })

  it('a single tying or below the heaviest earlier single is not a 1RM PR', () => {
    const history = setsInOrder(
      { weightLb: 250, reps: 1 },
      { weightLb: 250, reps: 1 },
      { weightLb: 240, reps: 1 },
    )
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[1]).achieved).not.toContain('oneRepMax')
    expect(prsOf(result, history[2]).achieved).not.toContain('oneRepMax')
    expect(heldOf(result, history[0])).toContain('oneRepMax')
  })

  it('a heavy triple is not a 1RM PR and does not block a lighter single', () => {
    const history = setsInOrder({ weightLb: 300, reps: 3 }, { weightLb: 280, reps: 1 })
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[0]).achieved).not.toContain('oneRepMax')
    expect(heldOf(result, history[1])).toEqual(['oneRepMax'])
  })

  it('on an isolation exercise a beaten 1RM PR loses its badge', () => {
    const history = setsInOrder({ weightLb: 50, reps: 1 }, { weightLb: 55, reps: 1 })
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[0]).achieved).toContain('oneRepMax')
    expect(heldOf(result, history[0])).toEqual([])
    expect(prsOf(result, history[0]).badge).toBeNull()
  })

  it('on a compound exercise a beaten 1RM PR keeps its badge as history; its beaten heaviest does not', () => {
    const history = setsInOrder({ weightLb: 300, reps: 1 }, { weightLb: 315, reps: 1 })
    const result = setPrs(history, COMPOUND)

    expect(heldOf(result, history[0])).toEqual(['oneRepMax'])
    expect(prsOf(result, history[0]).badge).toBe('oneRepMax')
    expect(heldOf(result, history[1])).toEqual(['oneRepMax', 'heaviest'])
  })
})

describe('Badge', () => {
  it('a set holding both heaviest and 1RM shows the 1RM badge and lists both', () => {
    const [single] = setsInOrder({ weightLb: 315, reps: 1 })
    const setWithPrs = prsOf(setPrs([single], COMPOUND), single)

    expect(setWithPrs.badge).toBe('oneRepMax')
    expect(setWithPrs.held).toEqual(['oneRepMax', 'heaviest'])
  })

  it('a set holding only heaviest or only most reps shows that badge', () => {
    // A set can never hold heaviest and most reps together: a new heaviest weight has no
    // earlier set at that weight to out-rep.
    const history = setsInOrder({ weightLb: 100, reps: 5 }, { weightLb: 100, reps: 6 })
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[0]).badge).toBe('heaviest')
    expect(prsOf(result, history[1]).badge).toBe('mostReps')
  })

  it('a set that holds nothing has no badge', () => {
    const history = setsInOrder({ weightLb: 100, reps: 5 }, { weightLb: 95, reps: 5 })

    expect(prsOf(setPrs(history, ISOLATION), history[1])).toMatchObject({ held: [], badge: null })
  })
})

describe('Warm-ups and PRs', () => {
  it('a warm-up set is never a PR, even the first set ever or a heavy single', () => {
    const [warmup] = setsInOrder({ weightLb: 315, reps: 1, isWarmup: true })
    const setWithPrs = prsOf(setPrs([warmup], ISOLATION), warmup)

    expect(setWithPrs.achieved).toEqual([])
    expect(setWithPrs.badge).toBeNull()
  })

  it('a heavy warm-up never blocks a later working set from a heaviest PR', () => {
    const history = setsInOrder({ weightLb: 315, reps: 5, isWarmup: true }, { weightLb: 225, reps: 5 })

    expect(heldOf(setPrs(history, ISOLATION), history[1])).toEqual(['heaviest'])
  })

  it('a heavy warm-up single never blocks a later working single from a 1RM PR', () => {
    const history = setsInOrder(
      { weightLb: 225, reps: 3 },
      { weightLb: 315, reps: 1, isWarmup: true },
      { weightLb: 225, reps: 1 },
    )

    expect(heldOf(setPrs(history, ISOLATION), history[2])).toEqual(['oneRepMax'])
  })

  it('a high-rep warm-up never blocks a most-reps PR at the same weight', () => {
    const history = setsInOrder(
      { weightLb: 100, reps: 5 },
      { weightLb: 100, reps: 20, isWarmup: true },
      { weightLb: 100, reps: 6 },
    )

    expect(heldOf(setPrs(history, ISOLATION), history[2])).toEqual(['mostReps'])
  })

  it('a warm-up never counts as the earlier set a most-reps PR needs', () => {
    const history = setsInOrder({ weightLb: 100, reps: 5, isWarmup: true }, { weightLb: 100, reps: 6 })

    expect(heldOf(setPrs(history, ISOLATION), history[1])).toEqual(['heaviest'])
  })
})

describe('Which set is earlier', () => {
  it('orders by completed-at, not by the order sets are passed in', () => {
    const [first, second] = setsInOrder({ weightLb: 135, reps: 5 }, { weightLb: 135, reps: 5 })
    const result = setPrs([second, first], ISOLATION)

    expect(result.map((setWithPrs) => setWithPrs.set)).toEqual([first, second])
    expect(heldOf(result, first)).toEqual(['heaviest'])
    expect(heldOf(result, second)).toEqual([])
  })

  it('breaks a completed-at tie by set number', () => {
    const at = '2026-02-01T10:00:00.000Z'
    const setTwo = historySet({ id: 'a', setNumber: 2, completedAt: at, weightLb: 135 })
    const setOne = historySet({ id: 'b', setNumber: 1, completedAt: at, weightLb: 135 })

    expect(heldOf(setPrs([setTwo, setOne], ISOLATION), setOne)).toEqual(['heaviest'])
  })

  it('breaks a completed-at and set-number tie by set id', () => {
    const at = '2026-02-01T10:00:00.000Z'
    const later = historySet({ id: 'b', setNumber: 1, completedAt: at, weightLb: 135 })
    const earlier = historySet({ id: 'a', setNumber: 1, completedAt: at, weightLb: 135 })

    expect(heldOf(setPrs([later, earlier], ISOLATION), earlier)).toEqual(['heaviest'])
  })
})

describe('Recomputed from the current history', () => {
  it('counts sets from the in-progress workout', () => {
    const finished = workout({ id: 'finished', startedAt: '2026-03-01T10:00:00.000Z' })
    const live = workout({ id: 'live', startedAt: '2026-04-01T10:00:00.000Z', endedAt: null })
    const old = finished.set({ weightLb: 225, reps: 5 })
    const today = live.set({ weightLb: 230, reps: 5 })
    const result = setPrs([old, today], ISOLATION)

    expect(prsOf(result, today).badge).toBe('heaviest')
    expect(heldOf(result, old)).toEqual([])
  })

  it('editing the PR set lighter moves the heaviest badge to the next set that beats it', () => {
    const [a, b, c] = setsInOrder(
      { weightLb: 200, reps: 5 },
      { weightLb: 250, reps: 5 },
      { weightLb: 225, reps: 5 },
    )
    expect(prsOf(setPrs([a, b, c], ISOLATION), c).badge).toBeNull()

    const edited = { ...b, weightLb: 210 }
    const result = setPrs([a, edited, c], ISOLATION)

    expect(heldOf(result, edited)).toEqual([])
    expect(prsOf(result, c).badge).toBe('heaviest')
  })

  it('deleting the PR set gives the badge back to the set it had beaten', () => {
    const [a, b] = setsInOrder({ weightLb: 200, reps: 5 }, { weightLb: 250, reps: 5 })
    expect(prsOf(setPrs([a, b], ISOLATION), a).badge).toBeNull()

    expect(prsOf(setPrs([a], ISOLATION), a).badge).toBe('heaviest')
  })

  it('an empty history has no PRs', () => {
    expect(setPrs([], COMPOUND)).toEqual([])
  })
})

describe('Current PRs', () => {
  it('a compound 1RM beaten by a later single is held but no longer current', () => {
    const history = setsInOrder({ weightLb: 300, reps: 1 }, { weightLb: 315, reps: 1 })
    const result = setPrs(history, COMPOUND)

    expect(prsOf(result, history[0])).toMatchObject({ held: ['oneRepMax'], current: [] })
    expect(prsOf(result, history[1]).current).toEqual(['oneRepMax', 'heaviest'])
  })

  it('an unbeaten compound 1RM is current', () => {
    const history = setsInOrder({ weightLb: 315, reps: 1 }, { weightLb: 300, reps: 1 })

    expect(prsOf(setPrs(history, COMPOUND), history[0]).current).toEqual(['oneRepMax', 'heaviest'])
  })

  it('on an isolation exercise current always equals held', () => {
    const history = setsInOrder(
      { weightLb: 50, reps: 1 },
      { weightLb: 55, reps: 1 },
      { weightLb: 55, reps: 8 },
    )
    const result = setPrs(history, ISOLATION)

    expect(prsOf(result, history[0])).toMatchObject({ held: [], current: [] })
    expect(prsOf(result, history[1])).toMatchObject({
      held: ['oneRepMax', 'heaviest'],
      current: ['oneRepMax', 'heaviest'],
    })
    expect(prsOf(result, history[2])).toMatchObject({ held: ['mostReps'], current: ['mostReps'] })
  })

  it('flagging the beating single as a warm-up makes the earlier compound 1RM current again', () => {
    const [a, b] = setsInOrder({ weightLb: 300, reps: 1 }, { weightLb: 315, reps: 1 })
    expect(prsOf(setPrs([a, b], COMPOUND), a).current).toEqual([])

    const result = setPrs([a, { ...b, isWarmup: true }], COMPOUND)

    expect(prsOf(result, a).current).toEqual(['oneRepMax', 'heaviest'])
    expect(prsOf(result, b)).toMatchObject({ held: [], current: [], badge: null })
  })

  it('removing the beating single makes the earlier compound 1RM current again', () => {
    const [a, b] = setsInOrder({ weightLb: 300, reps: 1 }, { weightLb: 315, reps: 1 })
    expect(prsOf(setPrs([a, b], COMPOUND), a).current).toEqual([])

    expect(prsOf(setPrs([a], COMPOUND), a).current).toEqual(['oneRepMax', 'heaviest'])
  })
})
